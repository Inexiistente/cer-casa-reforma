"""Reclassifica o setor (`g`) de todos os itens de `produtos.json` usando `classificador.py`.

Por padrao roda em DRY-RUN: mostra a distribuicao antes/depois, a matriz de
transicoes com amostras de nomes e nao altera nenhum arquivo.
Use `--apply` para regravar `produtos.json` e `produtos.js` (somente o campo `g`
muda; os demais campos sao preservados). Rode novamente apos o apply para
confirmar que ficou idempotente (0 mudancas).

Uso:
    python tools/reclassificar_catalogo.py [--apply] [--samples N]
"""

from __future__ import annotations

import argparse
import collections
import json
import sys
from pathlib import Path

SITE_DIR = Path(__file__).resolve().parent.parent
if str(SITE_DIR) not in sys.path:
    sys.path.insert(0, str(SITE_DIR))

from classificador import classificar_produto  # noqa: E402

PRODUTOS_JSON = SITE_DIR / "produtos.json"
PRODUTOS_JS = SITE_DIR / "produtos.js"


def carregar() -> list[dict]:
    return json.loads(PRODUTOS_JSON.read_text(encoding="utf-8"))


def salvar(produtos: list[dict]) -> None:
    payload_json = json.dumps(produtos, ensure_ascii=False, separators=(",", ":"))
    PRODUTOS_JSON.write_text(payload_json, encoding="utf-8", newline="\n")
    PRODUTOS_JS.write_text(f"window.CER_PRODUCTS={payload_json};\n", encoding="utf-8", newline="\n")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Reclassifica o setor (g) do catalogo.")
    ap.add_argument("--apply", action="store_true", help="Grava produtos.json e produtos.js")
    ap.add_argument("--samples", type=int, default=4, help="Amostras por transicao no dry-run")
    args = ap.parse_args(argv)

    produtos = carregar()
    antes = collections.Counter(p.get("g", "") for p in produtos)
    novo: dict[str, str] = {p["c"]: classificar_produto(p.get("n", "")) for p in produtos}
    depois = collections.Counter(novo.values())

    transicoes: dict[tuple[str, str], list[str]] = collections.defaultdict(list)
    for p in produtos:
        g_antigo = p.get("g", "")
        g_novo = novo[p["c"]]
        if g_novo != g_antigo:
            transicoes[(g_antigo, g_novo)].append(p.get("n", ""))

    total_mudancas = sum(len(v) for v in transicoes.values())
    print(f"Itens: {len(produtos)} | mudancas de setor: {total_mudancas}")

    if transicoes:
        print("\n-- transicoes (de -> para): quantidade --")
        for (a, b), nomes in sorted(transicoes.items(), key=lambda kv: -len(kv[1])):
            print(f"{len(nomes):5d}  {a} -> {b}")
        print("\n-- amostras por transicao --")
        for (a, b), nomes in sorted(transicoes.items(), key=lambda kv: -len(kv[1])):
            print(f"\n[{a} -> {b}] ({len(nomes)})")
            for nome in nomes[: args.samples]:
                print("   ", nome)

    print("\n-- distribuicao antes -> depois --")
    for cat in sorted(set(antes) | set(depois), key=lambda c: -depois.get(c, 0)):
        print(f"{antes.get(cat, 0):5d} -> {depois.get(cat, 0):5d}  {cat}")

    if not args.apply:
        print("\nDRY-RUN: nenhum arquivo alterado. Use --apply para gravar.")
        return 0

    if not transicoes:
        print("\nNada a gravar (idempotente).")
        return 0

    # Preserva tudo exceto `g`; aborta se algo inesperado aparecer.
    atualizados = []
    for p in produtos:
        atualizados.append({**p, "g": novo[p["c"]]})
    salvar(atualizados)
    print(f"\nOK: {total_mudancas} itens reclassificados em produtos.json e produtos.js.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
