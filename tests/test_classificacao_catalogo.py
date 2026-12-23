"""Invariantes do catalogo publicado (produtos.json / produtos.js / produtos-meta.json).

Garante que o campo `g` gravado e exatamente o resultado do classificador atual
(ou seja, a reclassificacao foi aplicada e e reproduzivel) e que a estrutura do
catalogo continua integra.
"""

from __future__ import annotations

import json
import sys
import unittest
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from classificador import classificar_produto  # noqa: E402
from sync_erp import nome_em_promocao  # noqa: E402

CHAVES_VALIDAS = (
    {"c", "n", "u", "p", "s", "g"},
    {"c", "n", "u", "p", "s", "g", "f"},
    {"c", "n", "u", "p", "s", "g", "d"},
    {"c", "n", "u", "p", "s", "g", "f", "d"},
)

PRODUTOS_JSON = RAIZ / "produtos.json"
PRODUTOS_JS = RAIZ / "produtos.js"
PRODUTOS_META = RAIZ / "produtos-meta.json"

SETORES = {
    "Argamassas e Rejuntes",
    "Banheiro e Cozinha",
    "Casa e Organização",
    "Cimento, Blocos e Telhas",
    "Diversos",
    "Elétrica e Iluminação",
    "Ferramentas",
    "Hidráulica",
    "Parafusos e Fixação",
    "Pisos e Revestimentos",
    "Portas, Janelas e Ferragens",
    "Segurança (EPI)",
    "Tintas",
    "Vedação e Impermeabilização",
}


class TestCatalogo(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.produtos = json.loads(PRODUTOS_JSON.read_text(encoding="utf-8"))
        cls.meta = json.loads(PRODUTOS_META.read_text(encoding="utf-8"))

    def test_meta_total_bate_com_catalogo(self) -> None:
        self.assertIsInstance(self.produtos, list)
        self.assertGreater(len(self.produtos), 0)
        self.assertEqual(self.meta["total"], len(self.produtos))
        self.assertTrue(str(self.meta.get("atualizado_em", "")).strip())

    def test_estrutura_dos_itens(self) -> None:
        vistos: set[str] = set()
        for p in self.produtos:
            with self.subTest(codigo=p.get("c")):
                self.assertIn(set(p), CHAVES_VALIDAS)
                self.assertIsInstance(p["c"], str)
                self.assertTrue(p["c"].strip())
                self.assertIsInstance(p["n"], str)
                self.assertTrue(p["n"].strip())
                self.assertIsInstance(p["u"], str)
                self.assertIsInstance(p["p"], (int, float))
                self.assertIsInstance(p["s"], bool)
                self.assertIsInstance(p["g"], str)
                self.assertIn(p["g"], SETORES)
                if "f" in p:
                    self.assertIsInstance(p["f"], str)
                    self.assertRegex(p["f"], r"^[0-9a-f]{8}$")
                if "d" in p:
                    # d = preco regular anterior: numero finito > p, so em promocao.
                    self.assertIsInstance(p["d"], (int, float))
                    self.assertNotIsInstance(p["d"], bool)
                    self.assertGreater(p["d"], p["p"])
                    self.assertTrue(
                        nome_em_promocao(p["n"]),
                        f"d presente sem PROMOCAO no nome: {p['c']}",
                    )
                self.assertNotIn(p["c"], vistos, f"codigo duplicado: {p['c']}")
                vistos.add(p["c"])

    def test_fotos_referenciadas_existem(self) -> None:
        com_foto = [p for p in self.produtos if p.get("f")]
        if not com_foto:
            self.skipTest("catalogo ainda sem fotos (f)")
        base = RAIZ / "assets" / "produtos"
        faltando = []
        for p in com_foto:
            for nome in (f"{p['f']}.webp", f"{p['f']}-t.webp"):
                alvo = base / nome
                if not alvo.is_file() or alvo.stat().st_size == 0:
                    faltando.append(nome)
        self.assertEqual(faltando[:20], [], "fotos referenciadas ausentes/vazias")

    def test_g_gravado_igual_classificador(self) -> None:
        divergentes = []
        for p in self.produtos:
            esperado = classificar_produto(p["n"])
            if p["g"] != esperado:
                divergentes.append((p["c"], p["g"], esperado, p["n"]))
        self.assertEqual(
            divergentes,
            [],
            "Itens com setor gravado diferente do classificador "
            "(rode tools/reclassificar_catalogo.py --apply): "
            f"{divergentes[:10]}",
        )

    def test_produtos_js_espelha_produtos_json(self) -> None:
        texto = PRODUTOS_JS.read_text(encoding="utf-8")
        prefixo = "window.CER_PRODUCTS="
        self.assertTrue(texto.startswith(prefixo))
        payload = texto[len(prefixo):].rstrip()
        self.assertTrue(payload.endswith(";"))
        dados = json.loads(payload[:-1])
        self.assertEqual(dados, self.produtos)

    def test_distribuicao_por_setor(self) -> None:
        contagem = Counter(p["g"] for p in self.produtos)
        # Todos os setores do site devem existir no catalogo.
        self.assertEqual(set(contagem), SETORES)
        # "Diversos" deve continuar existindo (fallback editorial), mas sem
        # concentrar a maior parte do catalogo.
        self.assertGreater(contagem["Diversos"], 0)
        self.assertLess(contagem["Diversos"], len(self.produtos) * 0.1)


if __name__ == "__main__":
    unittest.main()
