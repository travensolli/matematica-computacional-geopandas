"""Área e perímetro medidos no elipsoide, nunca em graus."""

from pathlib import Path

import geopandas as gpd
import pytest
from pyproj import Proj
from shapely.geometry import Polygon, box

from zoneamento.geo.crs import CRS_GEOGRAFICO, CRS_METRICO
from zoneamento.geo.medidas import area_e_perimetro, area_km2, area_m2, perimetro_m

SEMENTE = Path(__file__).resolve().parents[1] / "dados" / "semente"

#: Superfície do elipsoide WGS 84, em m².
SUPERFICIE_WGS84_M2 = 510_065_621_724_088.5

#: Área oficial de Jacareí, em km², nos metadados da malha municipal 2022 do IBGE.
AREA_IBGE_JACAREI_KM2 = 464.272


def test_octante_do_elipsoide():
    # O equador e os meridianos são geodésicas: o triângulo (0°, 0°), (90°, 0°), polo norte é
    # exatamente um oitavo da superfície do elipsoide.
    octante = Polygon([(0, 0), (90, 0), (0, 90)])
    area, perimetro = area_e_perimetro(octante)
    assert area == pytest.approx(SUPERFICIE_WGS84_M2 / 8, rel=1e-9)
    assert perimetro > 0


def test_quadrado_de_um_quilometro_na_grade_utm():
    # Um quadrado de 1 km × 1 km na grade UTM tem, no terreno, 1 km² dividido pelo fator de
    # escala de área da projeção (k² ≈ 0,99944 perto de Jacareí): o UTM encolhe a área.
    utm = gpd.GeoSeries([box(400_000, 7_420_000, 401_000, 7_421_000)], crs=CRS_METRICO)
    geografico = utm.to_crs(CRS_GEOGRAFICO)
    centro = geografico.iloc[0].centroid
    escala = Proj(CRS_METRICO).get_factors(centro.x, centro.y).areal_scale
    assert area_m2(geografico).iloc[0] == pytest.approx(1_000_000 / escala, rel=1e-5)
    assert area_km2(geografico).iloc[0] == pytest.approx(1.001)
    assert perimetro_m(geografico).iloc[0] == pytest.approx(4_000 / escala**0.5, rel=1e-5)


def test_anel_horario_tem_area_positiva():
    anti_horario = Polygon([(-46, -23.3), (-45.99, -23.3), (-45.99, -23.29), (-46, -23.29)])
    horario = Polygon(list(anti_horario.exterior.coords)[::-1])
    assert not horario.exterior.is_ccw
    assert area_e_perimetro(horario)[0] > 0
    assert area_e_perimetro(horario) == pytest.approx(area_e_perimetro(anti_horario))


def test_buraco_e_descontado_em_qualquer_sentido():
    externo = [(-46, -23.3), (-45.99, -23.3), (-45.99, -23.29), (-46, -23.29)]
    # O buraco no mesmo sentido do anel externo: o GeoJSON não permite, mas acontece.
    buraco = [(-45.997, -23.297), (-45.993, -23.297), (-45.993, -23.293), (-45.997, -23.293)]
    com_buraco = Polygon(externo, [buraco])
    esperado = area_e_perimetro(Polygon(externo))[0] - area_e_perimetro(Polygon(buraco))[0]
    assert area_e_perimetro(com_buraco)[0] == pytest.approx(esperado)


def test_municipio_contra_o_ibge():
    municipio = gpd.read_file(SEMENTE / "municipio.geojson")
    assert area_m2(municipio).iloc[0] / 1e6 == pytest.approx(AREA_IBGE_JACAREI_KM2, rel=1e-4)


def test_geometria_vazia_e_camada_vazia():
    assert area_e_perimetro(Polygon()) == (0.0, 0.0)
    vazia = gpd.GeoSeries([], crs=CRS_GEOGRAFICO)
    assert area_km2(vazia).empty
    assert perimetro_m(vazia).empty
