"""Sincronizador standalone do catalogo CeR Casa e Reforma com o ERP CentauroCloud.

Projetado para rodar tanto no GitHub Actions (via variaveis de ambiente / Secrets)
quanto localmente no PC da loja. Atualiza `produtos.json`, `produtos.js` e
`produtos-meta.json` com precos de venda, nomes, unidades, estoque e fotos
(campo `arquivo` do datatable) em tempo real.

Fotos: o campo `arquivo` traz um `<img>` com `data:` URI base64 (foto real) ou o
placeholder do ERP. Cada foto real vira hash8 (sha256 dos bytes originais) no
campo opcional `f` e dois WebPs em `assets/produtos/`: `<hash>-t.webp` (160px)
e `<hash>.webp` (ate 1000px). Arquivos existentes sao reaproveitados; orfaos
sao removidos depois de gravar o catalogo.

Promocao: o ERP sinaliza oferta pelo nome conter "PROMOÇÃO". O sync guarda o
preco regular anterior no campo opcional `d` (sempre por ultimo, depois de `f`):
promocao nova usa o preco anterior; promocao em andamento mantem o `d`; quando
a palavra sai do nome, o `d` deixa de existir.
"""

from __future__ import annotations

import asyncio
import base64
import binascii
import hashlib
import html
import io
import json
import os
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from classificador import classificar_produto, norm_txt

SITE_DIR = Path(__file__).resolve().parent
PRODUTOS_JSON = SITE_DIR / "produtos.json"
PRODUTOS_JS = SITE_DIR / "produtos.js"
PRODUTOS_META = SITE_DIR / "produtos-meta.json"
ASSETS_PRODUTOS_DIR = SITE_DIR / "assets" / "produtos"

FOTO_LADO_MINIATURA = 160
FOTO_LADO_GRANDE = 1000
FOTO_QUALIDADE_MINIATURA = 72
FOTO_QUALIDADE_GRANDE = 80

_FOTO_HASH_RE = re.compile(r"^[0-9a-f]{8}$")
_FOTO_ARQUIVO_RE = re.compile(r"^[0-9a-f]{8}(?:-t)?\.webp$")
_DATA_URI_IMAGEM_RE = re.compile(r"^data:image/[\w.+-]+;base64,(.*)$", re.IGNORECASE | re.DOTALL)

BRT = timezone(timedelta(hours=-3))
_TAG_RE = re.compile(r"<[^>]+>")
_PRICE_RE = re.compile(r"[\d.,]+")


def _norm_txt(s: str) -> str:
    return norm_txt(s)


def _classificar_setor(nome: str, mapa_existente: dict[str, str], codigo: str) -> str:
    return classificar_produto(nome)


_PROMO_NOME_RE = re.compile(r"\bpromoc(?:ao|oes)\b", re.IGNORECASE)


def nome_em_promocao(nome: str) -> bool:
    """True quando o nome traz a palavra PROMOÇÃO/PROMOÇÕES (sem acento/caixa)."""
    texto = unicodedata.normalize("NFD", str(nome or ""))
    texto = "".join(ch for ch in texto if unicodedata.category(ch) != "Mn")
    return bool(_PROMO_NOME_RE.search(texto))


def mapa_anteriores(existentes: list[dict]) -> dict[str, dict]:
    """Indexa o catalogo anterior por codigo (preserva setor e preco 'de')."""
    return {
        str(p.get("c", "")).strip(): p
        for p in existentes
        if isinstance(p, dict) and str(p.get("c", "")).strip()
    }


def preco_regular_anterior(
    codigo: str,
    nome: str,
    preco: float,
    anteriores: dict[str, dict],
) -> float | None:
    """Retorna o preco regular ('de') de um item em promocao, ou None.

    - Nome sem PROMOÇÃO -> None (promocao encerrada; o campo `d` some).
    - Item ja em promocao com `d` valido (> preco) -> mantem o `d`.
    - Promocao nova (anterior sem PROMOÇÃO) com preco anterior > preco -> usa o
      preco anterior como `d`.
    - Sem referencia valida -> None (a UI mostra 'OFERTA' sem percentual).
    """
    if not nome_em_promocao(nome):
        return None
    prev = anteriores.get(str(codigo or "").strip())
    if not isinstance(prev, dict):
        return None
    try:
        preco_atual = float(preco)
    except (TypeError, ValueError):
        return None
    if nome_em_promocao(str(prev.get("n") or "")):
        # Promocao em andamento: so mantem o `d` anterior se ainda for maior.
        d_prev = prev.get("d")
        if isinstance(d_prev, (int, float)) and not isinstance(d_prev, bool):
            if float(d_prev) > preco_atual:
                return round(float(d_prev), 2)
        return None
    # Promocao nova: o preco anterior (de item normal) vira o `d`.
    p_prev = prev.get("p")
    if isinstance(p_prev, (int, float)) and not isinstance(p_prev, bool):
        if float(p_prev) > preco_atual:
            return round(float(p_prev), 2)
    return None


def _parse_br_float(raw: Any) -> float:
    if raw is None:
        return 0.0
    if isinstance(raw, (int, float)):
        return float(raw)
    txt = html.unescape(_TAG_RE.sub(" ", str(raw))).strip()
    m = _PRICE_RE.search(txt)
    if not m:
        return 0.0
    num = m.group(0)
    if "," in num and "." in num:
        num = num.replace(".", "").replace(",", ".")
    elif "," in num:
        num = num.replace(",", ".")
    try:
        return float(num)
    except ValueError:
        return 0.0


class _ImgSrcParser(HTMLParser):
    """Extrai o primeiro `src` de `<img>` do HTML do campo `arquivo` do ERP."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.src: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if self.src is None and tag.lower() == "img":
            for nome, valor in attrs:
                if nome.lower() == "src" and valor:
                    self.src = valor
                    break

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)


def extrair_src_arquivo(arquivo_html: Any) -> str | None:
    """Retorna o `src` do `<img>` do valor do campo `arquivo` (ou None)."""
    if arquivo_html is None:
        return None
    texto = str(arquivo_html).strip()
    if not texto:
        return None
    if texto.lower().startswith("data:"):
        return texto
    parser = _ImgSrcParser()
    try:
        parser.feed(texto)
        parser.close()
    except Exception:
        return None
    return parser.src.strip() if parser.src else None


def decodificar_foto_arquivo(src: str | None) -> bytes | None:
    """Decodifica o data URI de imagem; placeholder, URL comum ou invalido -> None."""
    if not src:
        return None
    m = _DATA_URI_IMAGEM_RE.match(src.strip())
    if not m:
        return None
    payload = re.sub(r"\s+", "", m.group(1))
    if not payload or len(payload) % 4 == 1:
        return None
    payload += "=" * ((4 - len(payload) % 4) % 4)
    try:
        raw = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError):
        return None
    return raw or None


def registrar_foto(arquivo_html: Any, fotos_raw: dict[str, bytes], codigo: str = "") -> str | None:
    """Le a foto real do campo `arquivo` e registra os bytes originais por hash8.

    Retorna o hash de 8 hex (sha256 dos bytes originais) ou None quando o item
    nao tem foto real (placeholder, valor vazio/invalido) ou quando ha colisao.
    Nunca levanta excecao: falha de foto individual nao pode derrubar o sync.
    """
    try:
        raw = decodificar_foto_arquivo(extrair_src_arquivo(arquivo_html))
    except Exception as e:
        print(f"[sync-erp] aviso: foto ignorada ({codigo or '?'}): {e}")
        return None
    if not raw:
        return None
    h = hashlib.sha256(raw).hexdigest()[:8]
    existente = fotos_raw.get(h)
    if existente is not None and existente != raw:
        print(f"[sync-erp] aviso: colisao de hash {h} ({codigo or '?'}); foto descartada")
        return None
    if existente is None:
        fotos_raw[h] = raw
    return h


def _arquivo_webp_ok(caminho: Path) -> bool:
    try:
        return caminho.is_file() and caminho.stat().st_size > 0
    except OSError:
        return False


def _gerar_webp(raw: bytes, max_side: int, quality: int) -> bytes:
    from PIL import Image, ImageOps

    with Image.open(io.BytesIO(raw)) as origem:
        im = ImageOps.exif_transpose(origem)
        tem_alfa = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
        if tem_alfa:
            rgba = im.convert("RGBA")
            fundo = Image.new("RGB", rgba.size, (255, 255, 255))
            fundo.paste(rgba, mask=rgba.getchannel("A"))
            im = fundo
        elif im.mode != "RGB":
            im = im.convert("RGB")
        largura, altura = im.size
        escala = min(1.0, max_side / max(largura, altura))
        if escala < 1.0:
            resample = getattr(getattr(Image, "Resampling", Image), "LANCZOS")
            im = im.resize((max(1, round(largura * escala)), max(1, round(altura * escala))), resample)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=quality, method=4)
        return buf.getvalue()


def _gravar_atomico(destino: Path, data: bytes) -> None:
    tmp = destino.with_name(f"{destino.name}.tmp-{os.getpid()}")
    try:
        tmp.write_bytes(data)
        os.replace(tmp, destino)
    finally:
        try:
            if tmp.exists():
                tmp.unlink()
        except OSError:
            pass


def materializar_fotos(
    produtos: list[dict],
    fotos_raw: dict[str, bytes],
    assets_dir: Path = ASSETS_PRODUTOS_DIR,
) -> dict[str, int]:
    """Gera os WebPs que faltam (miniatura 160px e foto ate 1000px) por hash.

    - Par existente e valido e reaproveitado sem abrir a imagem nem importar Pillow.
    - Sem upscale; se faltar so uma variante, gera apenas ela.
    - Falha individual (bytes invalidos, Pillow ausente, erro de escrita): o hash
      fica sem par valido e o campo `f` e removido dos itens que o usam.
    """
    stats = {"hashes": 0, "gerados": 0, "reaproveitados": 0, "falhas": 0}
    assets_dir = Path(assets_dir)
    hashes: list[str] = []
    for p in produtos:
        h = p.get("f")
        if isinstance(h, str) and _FOTO_HASH_RE.match(h):
            if h not in hashes:
                hashes.append(h)
        elif "f" in p:
            p.pop("f", None)
    stats["hashes"] = len(hashes)
    if not hashes:
        return stats

    try:
        assets_dir.mkdir(parents=True, exist_ok=True)
    except OSError as e:
        print(f"[sync-erp] aviso: nao foi possivel criar {assets_dir}: {e}")

    ok: set[str] = set()
    pillow_importado = False
    pillow_ok = True
    for h in hashes:
        alvo_grande = assets_dir / f"{h}.webp"
        alvo_mini = assets_dir / f"{h}-t.webp"
        tem_grande = _arquivo_webp_ok(alvo_grande)
        tem_mini = _arquivo_webp_ok(alvo_mini)
        if tem_grande and tem_mini:
            ok.add(h)
            stats["reaproveitados"] += 1
            continue
        raw = fotos_raw.get(h)
        if not raw:
            stats["falhas"] += 1
            print(f"[sync-erp] aviso: sem bytes originais da foto {h}; item fica sem foto")
            continue
        if not pillow_importado:
            pillow_importado = True
            try:
                import PIL  # noqa: F401
            except Exception as e:
                pillow_ok = False
                print(f"[sync-erp] aviso: Pillow indisponivel ({e}); fotos novas nao serao geradas")
        if not pillow_ok:
            stats["falhas"] += 1
            continue
        criou_grande = False
        criou_mini = False
        try:
            if not tem_grande:
                _gravar_atomico(
                    alvo_grande,
                    _gerar_webp(raw, FOTO_LADO_GRANDE, FOTO_QUALIDADE_GRANDE),
                )
                criou_grande = True
            if not tem_mini:
                _gravar_atomico(
                    alvo_mini,
                    _gerar_webp(raw, FOTO_LADO_MINIATURA, FOTO_QUALIDADE_MINIATURA),
                )
                criou_mini = True
        except Exception as e:
            for criado, alvo in ((criou_grande, alvo_grande), (criou_mini, alvo_mini)):
                if criado:
                    try:
                        alvo.unlink(missing_ok=True)
                    except OSError:
                        pass
            stats["falhas"] += 1
            print(f"[sync-erp] aviso: falha ao gerar foto {h}: {e}")
            continue
        ok.add(h)
        stats["gerados"] += 1

    for p in produtos:
        if "f" in p and p.get("f") not in ok:
            p.pop("f", None)
    return stats


def podar_fotos_orfas(produtos: list[dict], assets_dir: Path = ASSETS_PRODUTOS_DIR) -> int:
    """Remove WebPs gerados (`<hash>.webp` / `<hash>-t.webp`) sem `f` que os referencie.

    Preserva `.gitkeep`, arquivos de outros nomes e qualquer hash ainda referenciado.
    """
    assets_dir = Path(assets_dir)
    if not assets_dir.is_dir():
        return 0
    referenciados = {
        p.get("f")
        for p in produtos
        if isinstance(p.get("f"), str) and _FOTO_HASH_RE.match(p.get("f"))
    }
    removidos = 0
    for entrada in assets_dir.iterdir():
        if not entrada.is_file() or not _FOTO_ARQUIVO_RE.match(entrada.name):
            continue
        if entrada.name[:8] in referenciados:
            continue
        try:
            entrada.unlink()
            removidos += 1
        except OSError as e:
            print(f"[sync-erp] aviso: nao foi possivel remover foto orfa {entrada.name}: {e}")
    return removidos


def _carregar_credenciais() -> tuple[str, str, str, str]:
    base_url = (os.environ.get("ERP_URL") or "https://app.centaurocloud.com.br").strip().rstrip("/")
    empresa = (os.environ.get("ERP_EMPRESA") or "casareforma").strip()
    usuario = (os.environ.get("ERP_USER") or "").strip()
    senha = (os.environ.get("ERP_PASS") or "").strip()

    if not usuario or not senha:
        raise RuntimeError(
            "Configure as variaveis de ambiente ERP_USER e ERP_PASS (e opcionalmente ERP_URL e ERP_EMPRESA)."
        )
    return base_url, empresa, usuario, senha


async def sincronizar() -> int:
    from playwright.async_api import async_playwright

    base_url, empresa, usuario, senha = _carregar_credenciais()

    existentes: list[dict] = []
    if PRODUTOS_JSON.exists():
        try:
            existentes = json.loads(PRODUTOS_JSON.read_text(encoding="utf-8"))
        except Exception:
            existentes = []
    mapa_setor = {str(p.get("c", "")).strip(): p.get("g", "Diversos") for p in existentes if p.get("c")}
    anteriores = mapa_anteriores(existentes)

    cols = ["id_produto", "nome", "codigo_de_barras", "unidade", "quantidade", "arquivo", "valor_de_venda", "id"]
    rows_raw: list[dict] = []

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context()
        context.set_default_timeout(30000)
        page = await context.new_page()
        try:
            await page.goto(f"{base_url}/login", wait_until="domcontentloaded")
            if empresa:
                await page.fill("#cnpj", empresa)
            await page.fill("#usuario", usuario)
            await page.fill("#senha", senha)
            await page.click("#butao")

            for _ in range(25):
                await page.wait_for_timeout(700)
                if "/login" not in page.url:
                    break
            if "/login" in page.url:
                raise RuntimeError("Falha no login do CentauroCloud (continua em /login).")

            start = 0
            page_size = 1000
            total_records = None

            while True:
                params = {
                    "draw": str((start // page_size) + 1),
                    "start": str(start),
                    "length": str(page_size),
                    "search[value]": "",
                    "search[regex]": "false",
                    "order[0][column]": "0",
                    "order[0][dir]": "asc",
                }
                for i, c in enumerate(cols):
                    params[f"columns[{i}][data]"] = c
                    params[f"columns[{i}][name]"] = ""
                    params[f"columns[{i}][searchable]"] = "true"
                    params[f"columns[{i}][orderable]"] = "true"
                    params[f"columns[{i}][search][value]"] = ""
                    params[f"columns[{i}][search][regex]"] = "false"

                resp = await page.request.get(
                    f"{base_url}/produtos/datatable",
                    params=params,
                    headers={
                        "X-Requested-With": "XMLHttpRequest",
                        "Referer": f"{base_url}/produtos",
                    },
                )
                if resp.status != 200:
                    raise RuntimeError(f"ERP retornou HTTP {resp.status} em /produtos/datatable (start={start})")

                js = await resp.json()
                chunk = js.get("data") or []
                if total_records is None:
                    total_records = int(js.get("recordsTotal") or 0)
                rows_raw.extend(chunk)
                start += len(chunk)
                if not chunk or (total_records and start >= total_records):
                    break
        finally:
            await browser.close()

    produtos: list[dict] = []
    vistos: set[str] = set()
    fotos_raw: dict[str, bytes] = {}
    for r in rows_raw:
        codigo = html.unescape(_TAG_RE.sub("", str(r.get("id_produto") or ""))).strip()
        nome = re.sub(r"\s+", " ", html.unescape(_TAG_RE.sub("", str(r.get("nome") or ""))).strip())
        if not nome:
            continue
        unidade = html.unescape(_TAG_RE.sub("", str(r.get("unidade") or "UN"))).strip().upper() or "UN"
        preco = round(_parse_br_float(r.get("valor_de_venda")), 2)
        estoque = _parse_br_float(r.get("quantidade"))
        if preco <= 0:
            continue
        chave = codigo or nome
        if chave in vistos:
            continue
        vistos.add(chave)
        item = {
            "c": codigo,
            "n": nome,
            "u": unidade,
            "p": preco,
            "s": estoque > 0,
            "g": _classificar_setor(nome, mapa_setor, codigo),
        }
        foto_hash = registrar_foto(r.get("arquivo"), fotos_raw, codigo)
        if foto_hash:
            item["f"] = foto_hash
        de = preco_regular_anterior(codigo, nome, preco, anteriores)
        if de is not None:
            item["d"] = de
        produtos.append(item)

    if len(produtos) < 100:
        raise RuntimeError(f"Retorno inesperado do ERP ({len(produtos)} produtos); abortando para proteger o catalogo.")

    foto_stats = materializar_fotos(produtos, fotos_raw)

    produtos.sort(key=lambda x: _norm_txt(x["n"]))
    payload_json = json.dumps(produtos, ensure_ascii=False, separators=(",", ":"))
    PRODUTOS_JSON.write_text(payload_json, encoding="utf-8", newline="\n")
    PRODUTOS_JS.write_text(f"window.CER_PRODUCTS={payload_json};\n", encoding="utf-8", newline="\n")

    meta = {
        "atualizado_em": datetime.now(BRT).strftime("%d/%m/%Y %H:%M"),
        "total": len(produtos),
    }
    PRODUTOS_META.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8", newline="\n")

    orfas = podar_fotos_orfas(produtos)
    com_foto = sum(1 for p in produtos if p.get("f"))
    print(
        f"[sync-erp] fotos: {com_foto}/{len(produtos)} itens com foto, "
        f"{foto_stats['hashes']} hash(es), {foto_stats['gerados']} gerado(s), "
        f"{foto_stats['reaproveitados']} reaproveitado(s), {foto_stats['falhas']} falha(s), "
        f"{orfas} orfao(s) removido(s)"
    )
    print(f"[sync-erp] OK: {len(produtos)} produtos atualizados em {meta['atualizado_em']}")
    return len(produtos)


if __name__ == "__main__":
    asyncio.run(sincronizar())
