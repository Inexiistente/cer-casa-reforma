"""Testes do pipeline de fotos do ERP (sync_erp: parse, hash, WebP e poda).

Usa apenas diretorios temporarios (nunca toca em `assets/produtos` real nem no
ERP). Casos que geram imagem sao pulados se Pillow nao estiver instalado; o
par existente e a poda rodam sem Pillow.
"""

from __future__ import annotations

import base64
import builtins
import hashlib
import io
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

RAIZ = Path(__file__).resolve().parent.parent
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

import sync_erp  # noqa: E402

try:
    from PIL import Image

    TEM_PIL = True
except Exception:  # pragma: no cover - ambiente sem Pillow
    TEM_PIL = False

PLACEHOLDER = "https://app.centaurocloud.com.br/assets/img/produtos/produto-sem-imagem.jpg"
HASH_RE = re.compile(r"^[0-9a-f]{8}$")


def data_uri(raw: bytes, mime: str = "image/jpeg") -> str:
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def arquivo_html(src: str) -> str:
    return (
        '<div class="img-zoom-wrapper text-center">\n'
        f'                <img src="{src}" class="img-zoom-thumb" alt="Imagem do produto">\n'
        "            </div>"
    )


def imagem_bytes(
    largura: int,
    altura: int,
    fmt: str = "PNG",
    mode: str = "RGB",
    color=(180, 90, 30),
) -> bytes:
    im = Image.new(mode, (largura, altura), color)
    buf = io.BytesIO()
    im.save(buf, fmt)
    return buf.getvalue()


def produtos_com(raw: bytes, quantidade: int = 1) -> tuple[list[dict], dict[str, bytes]]:
    h = hashlib.sha256(raw).hexdigest()[:8]
    produtos = [{"c": f"P{i}", "n": f"PRODUTO {i}", "f": h} for i in range(quantidade)]
    return produtos, {h: raw}


class TestExtracao(unittest.TestCase):
    def test_placeholder_nao_e_foto(self) -> None:
        src = sync_erp.extrair_src_arquivo(arquivo_html(PLACEHOLDER))
        self.assertEqual(src, PLACEHOLDER)
        fotos: dict[str, bytes] = {}
        self.assertIsNone(sync_erp.registrar_foto(arquivo_html(PLACEHOLDER), fotos))
        self.assertEqual(fotos, {})

    def test_vazio_none_ou_sem_img(self) -> None:
        for valor in (None, "", "   ", "<div></div>", "sem tag de imagem"):
            with self.subTest(valor=valor):
                self.assertIsNone(sync_erp.extrair_src_arquivo(valor))
                self.assertIsNone(sync_erp.registrar_foto(valor, {}))

    def test_html_real_com_aspas_simples_quebras_e_maiusculas(self) -> None:
        raw = b"\x89PNG\r\n\x1a\nconteudo-de-teste"
        payload = base64.b64encode(raw).decode("ascii")
        payload = payload[:8] + "\n  " + payload[8:]
        html = (
            "<div class='img-zoom-wrapper'>"
            f"<img class='img-zoom-thumb' alt='Imagem do produto' src='DATA:IMAGE/PNG;BASE64,{payload}'\n>"
            "</div>"
        )
        fotos: dict[str, bytes] = {}
        h = sync_erp.registrar_foto(html, fotos, "123")
        self.assertIsNotNone(h)
        self.assertRegex(h, HASH_RE)
        self.assertEqual(h, hashlib.sha256(raw).hexdigest()[:8])
        self.assertEqual(fotos[h], raw)

    def test_data_uri_direto_sem_html(self) -> None:
        raw = b"bytes-quaisquer-da-foto"
        src = data_uri(raw)
        self.assertEqual(sync_erp.extrair_src_arquivo(src), src)
        self.assertEqual(sync_erp.decodificar_foto_arquivo(src), raw)

    def test_base64_com_espacos_e_quebras(self) -> None:
        raw = b"\xff\xd8\xff\xe0" + bytes(range(64))
        payload = base64.b64encode(raw).decode("ascii")
        espacado = " \n".join(payload[i : i + 10] for i in range(0, len(payload), 10))
        self.assertEqual(sync_erp.decodificar_foto_arquivo(f"data:image/jpeg;base64,{espacado}"), raw)

    def test_base64_invalido_nao_levanta(self) -> None:
        for valor in (
            "data:image/jpeg;base64,!!!",
            "data:image/jpeg;base64,abcde",
            "data:image/jpeg;base64,",
            "data:image/jpeg;base64,****",
        ):
            with self.subTest(valor=valor):
                self.assertIsNone(sync_erp.decodificar_foto_arquivo(valor))
                self.assertIsNone(sync_erp.registrar_foto(arquivo_html(valor), {}))

    def test_data_uri_que_nao_e_imagem_base64(self) -> None:
        for valor in (
            "data:text/plain;base64,aGVsbG8=",
            "data:image/png,sem-base64",
            "https://app.centaurocloud.com.br/assets/img/produtos/produto-sem-imagem.jpg",
            "/uploads/foto.jpg",
        ):
            with self.subTest(valor=valor):
                self.assertIsNone(sync_erp.registrar_foto(arquivo_html(valor), {}))

    def test_sem_img_ou_sem_src(self) -> None:
        self.assertIsNone(sync_erp.extrair_src_arquivo("<div>sem imagem</div>"))
        self.assertIsNone(sync_erp.extrair_src_arquivo('<img class="x" alt="sem src">'))
        self.assertIsNone(sync_erp.registrar_foto(None, {}))

    def test_mesma_foto_mesmo_hash_e_dedupe(self) -> None:
        raw = b"foto-repetida-em-varios-itens"
        fotos: dict[str, bytes] = {}
        h1 = sync_erp.registrar_foto(arquivo_html(data_uri(raw)), fotos, "1")
        h2 = sync_erp.registrar_foto(arquivo_html(data_uri(raw)), fotos, "2")
        self.assertEqual(h1, h2)
        self.assertEqual(len(fotos), 1)
        outro = b"outra-foto-diferente"
        h3 = sync_erp.registrar_foto(arquivo_html(data_uri(outro)), fotos, "3")
        self.assertNotEqual(h1, h3)
        self.assertEqual(len(fotos), 2)

    def test_colisao_de_hash_descarta_segunda(self) -> None:
        raw = b"foto-original"
        h = hashlib.sha256(raw).hexdigest()[:8]
        fotos = {h: b"bytes-diferentes-com-mesmo-prefixo"}
        self.assertIsNone(sync_erp.registrar_foto(arquivo_html(data_uri(raw)), fotos, "9"))
        self.assertEqual(fotos[h], b"bytes-diferentes-com-mesmo-prefixo")


class TestMaterializacao(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self._tmp.name) / "produtos"
        self.dir.mkdir(parents=True, exist_ok=True)
        (self.dir / ".gitkeep").write_bytes(b"")

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def nomes(self) -> list[str]:
        return sorted(p.name for p in self.dir.iterdir())

    @unittest.skipUnless(TEM_PIL, "Pillow indisponivel")
    def test_gera_par_webp_com_dimensoes_corretas(self) -> None:
        raw = imagem_bytes(1200, 800, "PNG")
        produtos, fotos = produtos_com(raw)
        h = produtos[0]["f"]
        stats = sync_erp.materializar_fotos(produtos, fotos, self.dir)
        self.assertEqual(stats, {"hashes": 1, "gerados": 1, "reaproveitados": 0, "falhas": 0})
        self.assertEqual(produtos[0]["f"], h)
        grande = self.dir / f"{h}.webp"
        mini = self.dir / f"{h}-t.webp"
        self.assertTrue(grande.is_file() and grande.stat().st_size > 0)
        self.assertTrue(mini.is_file() and mini.stat().st_size > 0)
        with Image.open(grande) as im:
            self.assertEqual(im.format, "WEBP")
            self.assertEqual(im.size, (1000, 667))
        with Image.open(mini) as im:
            self.assertEqual(im.format, "WEBP")
            self.assertEqual(im.size, (160, 107))
        self.assertEqual(self.nomes(), [".gitkeep", f"{h}-t.webp", f"{h}.webp"])

    @unittest.skipUnless(TEM_PIL, "Pillow indisponivel")
    def test_sem_upscale(self) -> None:
        raw = imagem_bytes(80, 40, "JPEG")
        produtos, fotos = produtos_com(raw)
        h = produtos[0]["f"]
        sync_erp.materializar_fotos(produtos, fotos, self.dir)
        with Image.open(self.dir / f"{h}.webp") as im:
            self.assertEqual(im.size, (80, 40))
        with Image.open(self.dir / f"{h}-t.webp") as im:
            self.assertEqual(im.size, (80, 40))

    @unittest.skipUnless(TEM_PIL, "Pillow indisponivel")
    def test_alpha_achatado_em_rgb(self) -> None:
        raw = imagem_bytes(300, 300, "PNG", mode="RGBA", color=(255, 0, 0, 0))
        produtos, fotos = produtos_com(raw)
        h = produtos[0]["f"]
        stats = sync_erp.materializar_fotos(produtos, fotos, self.dir)
        self.assertEqual(stats["falhas"], 0)
        with Image.open(self.dir / f"{h}.webp") as im:
            self.assertEqual(im.format, "WEBP")
            self.assertEqual(im.mode, "RGB")
            self.assertEqual(im.size, (300, 300))

    @unittest.skipUnless(TEM_PIL, "Pillow indisponivel")
    def test_dois_itens_com_mesma_foto_gera_um_par(self) -> None:
        raw = imagem_bytes(400, 400, "PNG")
        produtos, fotos = produtos_com(raw, quantidade=3)
        h = produtos[0]["f"]
        stats = sync_erp.materializar_fotos(produtos, fotos, self.dir)
        self.assertEqual(stats["hashes"], 1)
        self.assertEqual(stats["gerados"], 1)
        self.assertEqual([p.get("f") for p in produtos], [h, h, h])
        self.assertEqual(self.nomes(), [".gitkeep", f"{h}-t.webp", f"{h}.webp"])

    def test_par_existente_reaproveitado_sem_abrir_imagem(self) -> None:
        h = "a1b2c3d4"
        (self.dir / f"{h}.webp").write_bytes(b"BIG-SENTINELA")
        (self.dir / f"{h}-t.webp").write_bytes(b"THUMB-SENTINELA")
        produtos = [{"c": "1", "f": h}]
        # bytes invalidos: se tentasse abrir/reencodar, falharia e removeria o `f`
        stats = sync_erp.materializar_fotos(produtos, {h: b"isto-nao-e-imagem"}, self.dir)
        self.assertEqual(stats, {"hashes": 1, "gerados": 0, "reaproveitados": 1, "falhas": 0})
        self.assertEqual(produtos[0].get("f"), h)
        self.assertEqual((self.dir / f"{h}.webp").read_bytes(), b"BIG-SENTINELA")
        self.assertEqual((self.dir / f"{h}-t.webp").read_bytes(), b"THUMB-SENTINELA")

    @unittest.skipUnless(TEM_PIL, "Pillow indisponivel")
    def test_so_uma_variante_faltando_gera_apenas_ela(self) -> None:
        raw = imagem_bytes(500, 500, "PNG")
        produtos, fotos = produtos_com(raw)
        h = produtos[0]["f"]
        (self.dir / f"{h}-t.webp").write_bytes(b"THUMB-SENTINELA")
        stats = sync_erp.materializar_fotos(produtos, fotos, self.dir)
        self.assertEqual(stats["gerados"], 1)
        self.assertEqual(stats["falhas"], 0)
        self.assertEqual(produtos[0].get("f"), h)
        self.assertEqual((self.dir / f"{h}-t.webp").read_bytes(), b"THUMB-SENTINELA")
        with Image.open(self.dir / f"{h}.webp") as im:
            self.assertEqual(im.format, "WEBP")
            self.assertEqual(im.size, (500, 500))

    @unittest.skipUnless(TEM_PIL, "Pillow indisponivel")
    def test_bytes_invalidos_removem_f_e_nao_deixam_arquivos(self) -> None:
        raw = b"isto definitivamente nao e uma imagem"
        produtos, fotos = produtos_com(raw, quantidade=2)
        stats = sync_erp.materializar_fotos(produtos, fotos, self.dir)
        self.assertEqual(stats["falhas"], 1)
        self.assertEqual(stats["gerados"], 0)
        self.assertEqual([p.get("f") for p in produtos], [None, None])
        self.assertEqual(self.nomes(), [".gitkeep"])

    def test_sem_bytes_originais_remove_f(self) -> None:
        h = "deadbeef"
        produtos = [{"c": "1", "f": h}]
        stats = sync_erp.materializar_fotos(produtos, {}, self.dir)
        self.assertEqual(stats["falhas"], 1)
        self.assertNotIn("f", produtos[0])
        self.assertEqual(self.nomes(), [".gitkeep"])

    def test_f_invalido_e_removido(self) -> None:
        produtos = [{"c": "1", "f": "ZZZZZZZZ"}, {"c": "2", "f": "123"}]
        stats = sync_erp.materializar_fotos(produtos, {}, self.dir)
        self.assertEqual(stats["hashes"], 0)
        self.assertEqual(produtos, [{"c": "1"}, {"c": "2"}])

    def test_pillow_ausente_mantem_par_existente_e_remove_f_novo(self) -> None:
        h_ok = "11112222"
        (self.dir / f"{h_ok}.webp").write_bytes(b"BIG")
        (self.dir / f"{h_ok}-t.webp").write_bytes(b"THUMB")
        raw = b"bytes-de-foto-nova-qualquer"
        h_novo = hashlib.sha256(raw).hexdigest()[:8]
        produtos = [{"c": "1", "f": h_ok}, {"c": "2", "f": h_novo}]
        real_import = builtins.__import__

        def sem_pil(name, *args, **kwargs):
            if name == "PIL" or name.startswith("PIL."):
                raise ImportError("Pillow indisponivel (teste)")
            return real_import(name, *args, **kwargs)

        with mock.patch.object(builtins, "__import__", side_effect=sem_pil):
            stats = sync_erp.materializar_fotos(produtos, {h_novo: raw}, self.dir)
        self.assertEqual(stats["reaproveitados"], 1)
        self.assertEqual(stats["falhas"], 1)
        self.assertEqual(produtos[0].get("f"), h_ok)
        self.assertNotIn("f", produtos[1])
        self.assertEqual(self.nomes(), [".gitkeep", f"{h_ok}-t.webp", f"{h_ok}.webp"])

    def test_sem_f_nao_cria_diretorio_nem_arquivos(self) -> None:
        produtos = [{"c": "1"}, {"c": "2"}]
        stats = sync_erp.materializar_fotos(produtos, {}, self.dir / "inexistente")
        self.assertEqual(stats["hashes"], 0)
        self.assertFalse((self.dir / "inexistente").exists())


class TestPoda(unittest.TestCase):
    def test_remove_apenas_webps_de_hash_orfao(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            d = Path(td)
            (d / ".gitkeep").write_bytes(b"")
            (d / "a1b2c3d4.webp").write_bytes(b"ref-big")
            (d / "a1b2c3d4-t.webp").write_bytes(b"ref-thumb")
            (d / "deadbeef.webp").write_bytes(b"orfa-big")
            (d / "deadbeef-t.webp").write_bytes(b"orfa-thumb")
            (d / "cafebabe.webp").write_bytes(b"orfa-big-2")
            (d / "notas.txt").write_text("x", encoding="utf-8")
            (d / "foo.webp").write_bytes(b"fora-do-padrao")
            (d / "a1b2c3d4.webp.tmp-1").write_bytes(b"tmp")
            produtos = [{"c": "1", "f": "a1b2c3d4"}, {"c": "2"}, {"c": "3", "f": "ZZZ"}]
            removidos = sync_erp.podar_fotos_orfas(produtos, d)
            self.assertEqual(removidos, 3)
            self.assertEqual(
                sorted(p.name for p in d.iterdir()),
                [
                    ".gitkeep",
                    "a1b2c3d4-t.webp",
                    "a1b2c3d4.webp",
                    "a1b2c3d4.webp.tmp-1",
                    "foo.webp",
                    "notas.txt",
                ],
            )

    def test_preserva_referenciados_e_diretorio_ausente(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            d = Path(td)
            (d / "0f1e2d3c.webp").write_bytes(b"big")
            (d / "0f1e2d3c-t.webp").write_bytes(b"thumb")
            produtos = [{"c": "1", "f": "0f1e2d3c"}, {"c": "2", "f": "0f1e2d3c"}]
            self.assertEqual(sync_erp.podar_fotos_orfas(produtos, d), 0)
            self.assertEqual(sync_erp.podar_fotos_orfas([], d / "nao-existe"), 0)


if __name__ == "__main__":
    unittest.main()
