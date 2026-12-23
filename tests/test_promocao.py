"""Testes da regra de promocao do catalogo (sync_erp: nome + campo `d`).

Regras:
- nome com a palavra PROMOÇÃO/PROMOÇÕES (sem acento/caixa) => item em oferta;
- promocao nova: `d` = preco do item anterior (que era normal), se maior que o atual;
- promocao em andamento: mantem o `d` anterior valido (> preco atual);
- nome sem PROMOÇÃO: `d` some (None);
- sem referencia valida: None (a UI mostra "OFERTA" sem percentual).
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

import sync_erp  # noqa: E402


def item(codigo: str, nome: str, preco: float, **extra) -> dict:
    base = {"c": codigo, "n": nome, "u": "UN", "p": preco, "s": True, "g": "Diversos"}
    base.update(extra)
    return base


class NomeEmPromocaoTest(unittest.TestCase):
    def test_aceita_variacoes(self):
        for nome in [
            "CIMENTO CP3 32 liz PROMOÇÃO",
            "CIMENTO CP3 32 liz promocao",
            "TINTA ACRILICA Promoção",
            "TINTA PROMOÇÕES",
            "PROMOÇÃO",
            "PROMOÇÃO.",
            "KIT PROMOÇÃO ESPECIAL",
        ]:
            with self.subTest(nome=nome):
                self.assertTrue(sync_erp.nome_em_promocao(nome))

    def test_rejeita_nao_promocao(self):
        for nome in [
            "CIMENTO CP3 32 liz",
            "PROMO",
            "PROMOCIONAL",
            "PROMOÇÃOX",
            "",
            None,
        ]:
            with self.subTest(nome=nome):
                self.assertFalse(sync_erp.nome_em_promocao(nome))


class MapaAnterioresTest(unittest.TestCase):
    def test_indexa_por_codigo(self):
        existentes = [
            item("0649", "CIMENTO", 37.9),
            item("", "SEM CODIGO", 1.0),
            {"n": "SEM CODIGO 2", "p": 2.0},
            "invalido",
        ]
        mapa = sync_erp.mapa_anteriores(existentes)
        self.assertEqual(set(mapa.keys()), {"0649"})
        self.assertEqual(mapa["0649"]["p"], 37.9)


class PrecoRegularAnteriorTest(unittest.TestCase):
    def test_promocao_nova_usa_preco_anterior(self):
        anteriores = sync_erp.mapa_anteriores([item("0649", "CIMENTO CP3 32 liz", 37.9)])
        de = sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, anteriores)
        self.assertEqual(de, 37.9)

    def test_promocao_em_andamento_mantem_d(self):
        anteriores = sync_erp.mapa_anteriores(
            [item("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, d=37.9)]
        )
        de = sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 35.9, anteriores)
        self.assertEqual(de, 37.9)

    def test_promocao_em_andamento_com_d_invalido_vira_none(self):
        anteriores = sync_erp.mapa_anteriores(
            [item("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, d=37.9)]
        )
        self.assertIsNone(
            sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 37.9, anteriores)
        )
        self.assertIsNone(
            sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 40.0, anteriores)
        )

    def test_promocao_em_andamento_sem_d_nao_usa_preco_de_promocao(self):
        anteriores = sync_erp.mapa_anteriores(
            [item("0700", "TINTA PROMOÇÃO", 99.9)]
        )
        self.assertIsNone(
            sync_erp.preco_regular_anterior("0700", "TINTA PROMOÇÃO", 89.9, anteriores)
        )

    def test_promocao_termina_remove_d(self):
        anteriores = sync_erp.mapa_anteriores(
            [item("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, d=37.9)]
        )
        self.assertIsNone(
            sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz", 33.9, anteriores)
        )
        self.assertIsNone(
            sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz", 37.9, anteriores)
        )

    def test_promocao_nova_sem_desconto_nao_tem_d(self):
        for preco_anterior in (30.0, 33.9):
            anteriores = sync_erp.mapa_anteriores([item("0700", "TINTA", preco_anterior)])
            with self.subTest(preco_anterior=preco_anterior):
                self.assertIsNone(
                    sync_erp.preco_regular_anterior("0700", "TINTA PROMOÇÃO", 33.9, anteriores)
                )

    def test_sem_item_anterior_ou_codigo_vazio(self):
        self.assertIsNone(
            sync_erp.preco_regular_anterior("9999", "X PROMOÇÃO", 10.0, {})
        )
        anteriores = sync_erp.mapa_anteriores([item("", "X", 20.0)])
        self.assertIsNone(
            sync_erp.preco_regular_anterior("", "X PROMOÇÃO", 10.0, anteriores)
        )

    def test_item_normal_anterior_com_d_nao_contamina(self):
        anteriores = sync_erp.mapa_anteriores([item("0700", "TINTA", 20.0, d=50.0)])
        de = sync_erp.preco_regular_anterior("0700", "TINTA PROMOÇÃO", 15.0, anteriores)
        self.assertEqual(de, 20.0)

    def test_arredonda_para_duas_casas(self):
        anteriores = sync_erp.mapa_anteriores([item("0700", "TINTA", 37.899)])
        de = sync_erp.preco_regular_anterior("0700", "TINTA PROMOÇÃO", 33.9, anteriores)
        self.assertEqual(de, 37.9)

    def test_ciclo_completo_normal_promo_normal(self):
        # ciclo 1: item normal
        catalogo = [item("0649", "CIMENTO CP3 32 liz", 37.9)]
        self.assertNotIn("d", catalogo[0])
        # ciclo 2: ERP renomeia para PROMOÇÃO com preco menor -> d = 37.9
        anteriores = sync_erp.mapa_anteriores(catalogo)
        de = sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, anteriores)
        catalogo = [item("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, d=de)]
        self.assertEqual(catalogo[0]["d"], 37.9)
        # ciclo 3: promo continua -> mantem 37.9
        anteriores = sync_erp.mapa_anteriores(catalogo)
        de = sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, anteriores)
        self.assertEqual(de, 37.9)
        # ciclo 4: promo termina -> sem d
        anteriores = sync_erp.mapa_anteriores(
            [item("0649", "CIMENTO CP3 32 liz PROMOÇÃO", 33.9, d=de)]
        )
        de = sync_erp.preco_regular_anterior("0649", "CIMENTO CP3 32 liz", 37.9, anteriores)
        self.assertIsNone(de)


if __name__ == "__main__":
    unittest.main(verbosity=2)
