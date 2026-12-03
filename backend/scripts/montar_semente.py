"""Monta a semente de Jacareí em `dados/semente/` a partir dos dados de `dados/brutos/`.

    python scripts/baixar_fontes.py    # uma vez, para ter os dados brutos
    python scripts/montar_semente.py

Saída, sempre igual para os mesmos dados brutos:
- municipio.geojson: o limite do IBGE, o universo U;
- areas.geojson: sete áreas, montadas aqui com o GeoPandas sobre feições reais;
- estabelecimentos.geojson: escolas e indústrias do OpenStreetMap, a Fatec Jacareí na coordenada
  do material de apoio e as residências do Overture Maps;
- metadados.json: fonte, data de extração, escala, licença e quantidade de cada origem, e o
  referencial dos cálculos, servidos em GET /api/metadados.

O OpenStreetMap não mapeia as casas de Jacareí uma a uma (no Residencial Fogaça há só uma). As
residências vêm das construções do Overture Maps, quase todas extraídas de imagem de satélite
(Google Open Buildings e Microsoft ML Buildings), recortadas pelo raio de 1 km da Fatec unido ao
Residencial Fogaça. Como as construções não dizem o que são, é residência toda construção que não
contém uma escola ou indústria cadastrada, que o OpenStreetMap não marca com outro uso e que não
fica dentro de um parque. Cada uma vira um ponto dentro do próprio polígono.
"""

import json
from pathlib import Path

import geopandas as gpd
import pandas as pd
import shapely
from shapely.geometry import Point, Polygon

RAIZ = Path(__file__).resolve().parents[1]
BRUTOS = RAIZ / "dados" / "brutos"
SEMENTE = RAIZ / "dados" / "semente"

# O UTM 23S serve só para construir com distâncias em metros (o buffer e a folga das envoltórias).
# As medidas da aplicação são feitas no elipsoide.
GEOGRAFICO, METRICO = "EPSG:4326", "EPSG:31983"
#: Data de criação gravada nas áreas da semente.
CRIADO_EM = "2026-11-24T00:00:00"
#: Dia em que a semente foi montada, publicado em metadados.json. Atualize a cada remontagem com
#: dados brutos novos: o script para se a Overpass trouxer uma data posterior a esta.
MONTADA_EM = "2026-12-03"
#: Área de Jacareí nos metadados da malha 2022 do IBGE, se o arquivo bruto não a trouxer.
AREA_OFICIAL_KM2 = 464.272
#: Figura 14 das notas de aula: o ponto "Fatec Jacareí" (latitude −23,29521, longitude −45,96692).
FATEC = Point(-45.96692, -23.29521)

#: Versão do Overture Maps das construções; a mesma de VERSAO_OVERTURE em baixar_fontes.py.
VERSAO_OVERTURE = "2026-11-18.0"
#: Descrição de cada base do Overture, pela coluna `fonte` das residências.
BASES_OVERTURE = {
    "Google Open Buildings": "detectadas pelo Google em imagem de satélite",
    "Microsoft ML Buildings": "detectadas pela Microsoft em imagem de satélite",
    "OpenStreetMap": "desenhadas pelos colaboradores do OpenStreetMap",
}

#: Classes de construção do OpenStreetMap aceitas como residência; sem classe também é aceita.
CLASSES_RESIDENCIAIS = {"house", "apartments", "residential", "detached", "semidetached_house"}

#: Feições do OpenStreetMap usadas como forma das áreas (ids de way).
OSM = {
    "fitesa": 835360216,
    "armco": 835349096,
    "heineken": 835349092,
    "dow": 621267423,
    "basf": 621271229,
    "residencial_fogaca": 769926686,
    "viveiro": 618513666,
    "parque_da_cidade": 323308140,
}


def _elementos(arquivo: str) -> list[dict]:
    return json.loads((BRUTOS / arquivo).read_text(encoding="utf-8"))["elements"]


def _poligono_osm(arquivo: str, way: int) -> Polygon:
    elemento = next(e for e in _elementos(arquivo) if e["id"] == way)
    return Polygon([(p["lon"], p["lat"]) for p in elemento["geometry"]])


def _em_metros(geometria):
    return gpd.GeoSeries([geometria], crs=GEOGRAFICO).to_crs(METRICO).iloc[0]


def _em_graus(geometria):
    return gpd.GeoSeries([geometria], crs=METRICO).to_crs(GEOGRAFICO).iloc[0]


def _envoltoria(geometrias: list, folga_m: float) -> Polygon:
    """Envoltória convexa das feições, com uma folga em metros: a área de um conjunto de lotes."""
    uniao = shapely.unary_union([_em_metros(g) for g in geometrias])
    return _em_graus(uniao.convex_hull.buffer(folga_m))


def municipio() -> gpd.GeoDataFrame:
    u = gpd.read_file(BRUTOS / "ibge_municipio.geojson").to_crs(GEOGRAFICO)
    return u.assign(nome="Jacareí", fonte="IBGE, malha municipal")[
        ["codarea", "nome", "fonte", "geometry"]
    ]


def areas() -> gpd.GeoDataFrame:
    uso = "osm_uso_do_solo.json"
    parques = "osm_parques.json"
    linhas = [
        (
            "Entorno da Fatec Jacareí",
            "desenhada sobre o mapa",
            Polygon(
                [
                    (-45.9735, -23.2930),
                    (-45.9630, -23.2925),
                    (-45.9620, -23.2990),
                    (-45.9640, -23.3030),
                    (-45.9700, -23.3030),
                    (-45.9750, -23.2985),
                ]
            ),
        ),
        (
            "Raio de 1 km da Fatec",
            "buffer de 1 km calculado com o GeoPandas",
            _em_graus(_em_metros(FATEC).buffer(1000, quad_segs=16)),
        ),
        (
            "Polo industrial da Via Dutra",
            "envoltória dos lotes industriais do OpenStreetMap",
            _envoltoria(
                [_poligono_osm(uso, OSM[k]) for k in ("fitesa", "armco", "heineken", "dow")]
                + [Point(-45.98075, -23.28478)],
                folga_m=120,
            ),
        ),
        (
            "Distrito industrial BASF–Sany",
            "envoltória dos lotes industriais do OpenStreetMap",
            _envoltoria([_poligono_osm(uso, OSM["basf"]), Point(-45.9692, -23.27033)], folga_m=150),
        ),
        (
            "Residencial Fogaça",
            f"OpenStreetMap, way/{OSM['residencial_fogaca']}",
            _poligono_osm(uso, OSM["residencial_fogaca"]),
        ),
        (
            "Viveiro Municipal",
            f"OpenStreetMap, way/{OSM['viveiro']}",
            _poligono_osm(parques, OSM["viveiro"]),
        ),
        (
            "Parque da Cidade",
            f"OpenStreetMap, way/{OSM['parque_da_cidade']}",
            _poligono_osm(parques, OSM["parque_da_cidade"]),
        ),
    ]
    return gpd.GeoDataFrame(
        {
            "id": range(1, len(linhas) + 1),
            "nome": [nome for nome, _, _ in linhas],
            "fonte": [fonte for _, fonte, _ in linhas],
            "criado_em": CRIADO_EM,
        },
        geometry=[geometria for _, _, geometria in linhas],
        crs=GEOGRAFICO,
    )


def _pontos_osm(arquivo: str, tipo: str, universo) -> gpd.GeoDataFrame:
    """Feições com nome, reduzidas ao centro, dentro de U e sem nomes repetidos."""
    linhas = []
    for e in _elementos(arquivo):
        nome = e.get("tags", {}).get("name")
        centro = e.get("center") or ({"lat": e["lat"], "lon": e["lon"]} if "lat" in e else None)
        if nome and centro:
            linhas.append(
                {
                    "nome": nome.strip(),
                    "tipo": tipo,
                    "fonte": "OpenStreetMap",
                    "osm_id": f"{e['type']}/{e['id']}",
                    "geometry": Point(centro["lon"], centro["lat"]),
                }
            )
    pontos = gpd.GeoDataFrame(linhas, geometry="geometry", crs=GEOGRAFICO)
    pontos = pontos[pontos.within(universo)].drop_duplicates("nome")
    return pontos.sort_values("nome", key=lambda s: s.str.lower()).reset_index(drop=True)


def residencias(
    lista_areas: gpd.GeoDataFrame, nao_residenciais: gpd.GeoDataFrame
) -> gpd.GeoDataFrame:
    """Construções do Overture no raio de 1 km da Fatec ∪ Residencial Fogaça, como pontos.

    Fica de fora a construção que contém uma escola ou indústria, que o OpenStreetMap marca com um
    uso não residencial ou que está dentro de um parque (no parque, são quiosques e sedes).
    """
    por_nome = lista_areas.set_index("nome").geometry
    recorte = shapely.union(por_nome["Raio de 1 km da Fatec"], por_nome["Residencial Fogaça"])
    parques = shapely.union(por_nome["Parque da Cidade"], por_nome["Viveiro Municipal"])
    c = gpd.read_file(BRUTOS / "overture_construcoes.geojson").to_crs(GEOGRAFICO)
    c = c[c.within(recorte) & ~c.intersects(parques)]
    c = c[c["class"].isna() | c["class"].isin(CLASSES_RESIDENCIAIS)]
    contem = gpd.sjoin(c, nao_residenciais[["geometry"]], predicate="contains").index
    c = c.drop(index=contem.unique()).sort_values("id")
    return gpd.GeoDataFrame(
        {
            "nome": [f"Residência {i}" for i in range(1, len(c) + 1)],
            "tipo": "residencia",
            "fonte": "Overture Maps, " + c["fonte"].fillna("sem fonte"),
            "osm_id": None,
        },
        geometry=c.representative_point().to_numpy(),
        crs=GEOGRAFICO,
    )


def estabelecimentos(universo, lista_areas: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    escolas = _pontos_osm("osm_ensino.json", "escola", universo)
    industrias = _pontos_osm("osm_industria.json", "industria", universo)
    fatec = gpd.GeoDataFrame(
        [
            {
                "nome": "Fatec Jacareí",
                "tipo": "escola",
                "fonte": "material de apoio, Figura 14",
                "osm_id": None,
                "geometry": FATEC,
            }
        ],
        geometry="geometry",
        crs=GEOGRAFICO,
    )
    outros = pd.concat([fatec, escolas, industrias], ignore_index=True)
    casas = residencias(lista_areas, gpd.GeoDataFrame(outros, geometry="geometry", crs=GEOGRAFICO))
    todos = pd.concat([outros, casas], ignore_index=True)
    todos = gpd.GeoDataFrame(todos, geometry="geometry", crs=GEOGRAFICO)
    todos.insert(0, "id", range(1, len(todos) + 1))
    todos["criado_em"] = CRIADO_EM
    return todos[["id", "nome", "tipo", "fonte", "osm_id", "criado_em", "geometry"]]


def gravar(gdf: gpd.GeoDataFrame, nome: str) -> None:
    gdf.to_file(
        SEMENTE / f"{nome}.geojson",
        driver="GeoJSON",
        engine="pyogrio",
        layer=nome,
        COORDINATE_PRECISION=7,
        RFC7946="YES",
    )


#: Licença e atribuição de tudo o que vem do OpenStreetMap.
LICENCA_OSM = {
    "url": "https://www.openstreetmap.org/copyright",
    "datum": "WGS 84",
    "licenca": "ODbL 1.0",
    "atribuicao": "© colaboradores do OpenStreetMap",
}
URL_MALHA = "https://servicodados.ibge.gov.br/api/v3/malhas/municipios/3524402?periodo=2022"
#: Descrição de cada fonte das áreas, como gravada na coluna `fonte` (sem o id do way).
DESCRICAO_AREAS = {
    "desenhada sobre o mapa": "Polígono desenhado à mão sobre o mapa de fundo.",
    "buffer de 1 km calculado com o GeoPandas": (
        "Buffer de 1 km em volta da Fatec, construído em SIRGAS 2000 / UTM 23S."
    ),
    "envoltória dos lotes industriais do OpenStreetMap": (
        "Envoltória convexa de lotes industriais do OpenStreetMap, com folga de 120 m a 150 m."
    ),
    "OpenStreetMap, way": "Contorno de um way do OpenStreetMap; o id está na fonte de cada área.",
}
REFERENCIAL = {
    "datum": (
        "SIRGAS 2000 (IBGE) e WGS 84 (OpenStreetMap), tratados como equivalentes: a diferença "
        "entre eles fica abaixo da precisão dos dados."
    ),
    "coordenadas": "Longitude e latitude em graus (EPSG:4326), gravadas com 7 casas decimais.",
    "conjuntos": "União, intersecção, diferença e pertinência calculadas em longitude e latitude.",
    "medidas": "Área e perímetro medidos no elipsoide WGS 84 (pyproj.Geod).",
    "exibicao": "Web Mercator (EPSG:3857), a projeção dos mapas de fundo.",
}


def _extraido_em(*arquivos: str) -> str | None:
    """O `timestamp_osm_base` mais antigo das respostas da Overpass: a base consultada."""
    instantes = []
    for arquivo in arquivos:
        try:
            dados = json.loads((BRUTOS / arquivo).read_text(encoding="utf-8"))
            instantes.append(dados["osm3s"]["timestamp_osm_base"])
        except (FileNotFoundError, KeyError, TypeError, json.JSONDecodeError):
            return None
    return min(instantes) if instantes else None


def _area_oficial_km2() -> float:
    """A área do município nos metadados da malha do IBGE, para conferir a medida."""
    try:
        dados = json.loads((BRUTOS / "ibge_metadados.json").read_text(encoding="utf-8"))
        dados = dados[0] if isinstance(dados, list) else dados
        return float(dados["area"]["dimensao"])
    except (FileNotFoundError, KeyError, IndexError, TypeError, ValueError):
        return AREA_OFICIAL_KM2


def _origens_das_areas(lista_areas: gpd.GeoDataFrame, extraido_em: str | None) -> list[dict]:
    fontes = lista_areas["fonte"].str.replace(r"^(OpenStreetMap, way)/\d+$", r"\1", regex=True)
    origens = []
    for fonte, quantidade in fontes.value_counts(sort=False).items():
        origem = {"fonte": fonte, "descricao": DESCRICAO_AREAS.get(fonte)}
        if "OpenStreetMap" in fonte:
            origem |= LICENCA_OSM | {"extraido_em": extraido_em}
        origens.append(origem | {"quantidade": int(quantidade)})
    origens.append({"fonte": "cadastro", "descricao": "Áreas desenhadas na interface."})
    return origens


def _origens_das_residencias(por_fonte: pd.Series) -> list[dict]:
    """Uma origem por base do Overture Maps, na ordem da coluna `fonte` das residências."""
    origens = []
    for fonte, quantidade in sorted(por_fonte.items()):
        if not str(fonte).startswith("Overture Maps, "):
            continue
        base = str(fonte).removeprefix("Overture Maps, ")
        origens.append(
            {
                "fonte": fonte,
                "descricao": (
                    f"Construções {BASES_OVERTURE.get(base, 'sem descrição')}, da versão "
                    f"{VERSAO_OVERTURE} do Overture Maps, no raio de 1 km da Fatec e no "
                    "Residencial Fogaça. É residência a que não contém escola nem indústria, não "
                    "tem outro uso no OpenStreetMap e fica fora dos parques."
                ),
                "url": "https://docs.overturemaps.org/attribution/",
                "datum": "WGS 84",
                "licenca": "ODbL 1.0",
                "atribuicao": "© colaboradores do OpenStreetMap, Overture Maps Foundation",
                # As versões do Overture levam a data da publicação no nome.
                "extraido_em": VERSAO_OVERTURE[:10],
                "quantidade": int(quantidade),
            }
        )
    return origens


def metadados(lista_areas: gpd.GeoDataFrame, lista_estabelecimentos: gpd.GeoDataFrame) -> dict:
    """O conteúdo de metadados.json, com as quantidades contadas nas próprias camadas."""
    osm_locais = _extraido_em("osm_ensino.json", "osm_industria.json")
    osm_areas = _extraido_em("osm_uso_do_solo.json", "osm_parques.json")
    observacao = None
    if osm_locais is None or osm_areas is None:
        observacao = (
            "A data da extração do OpenStreetMap não foi registrada nesta semente: o "
            "timestamp_osm_base da Overpass não foi copiado dos dados brutos, que não são "
            "versionados."
        )
    extraidos = [d for d in (osm_locais, osm_areas) if d is not None]
    if extraidos and max(extraidos)[:10] > MONTADA_EM:
        raise ValueError(
            f"Os dados brutos são de {max(extraidos)[:10]}, depois de MONTADA_EM ({MONTADA_EM}): "
            "atualize a constante com a data desta montagem."
        )
    por_fonte = lista_estabelecimentos["fonte"].value_counts()
    do_osm = lista_estabelecimentos[lista_estabelecimentos["fonte"] == "OpenStreetMap"]
    por_tipo = do_osm["tipo"].value_counts()
    return {
        "semente": {"montada_em": MONTADA_EM, "observacao": observacao},
        "referencial": REFERENCIAL,
        "camadas": [
            {
                "camada": "municipio",
                "titulo": "Limite do município",
                "aviso": (
                    "Limite generalizado, publicado na escala 1:250.000: de perto, o traço é "
                    "aproximado."
                ),
                "origens": [
                    {
                        "fonte": "IBGE, Malha Municipal 2022",
                        "descricao": (
                            "API de malhas v3 do IBGE, na qualidade máxima, com os limites de "
                            "31/07/2022."
                        ),
                        "url": URL_MALHA,
                        "periodo": "2022",
                        "escala": "1:250.000",
                        "datum": "SIRGAS 2000",
                        "licenca": (
                            "Dados públicos, com citação da fonte; licença formal a confirmar."
                        ),
                        "atribuicao": "IBGE",
                        "quantidade": 1,
                        "area_oficial_km2": _area_oficial_km2(),
                    }
                ],
            },
            {
                "camada": "estabelecimentos",
                "titulo": "Locais",
                "origens": [
                    {
                        "fonte": "OpenStreetMap",
                        "descricao": (
                            f"{por_tipo.get('escola', 0)} escolas e "
                            f"{por_tipo.get('industria', 0)} indústrias, pela Overpass API."
                        ),
                        **LICENCA_OSM,
                        "extraido_em": osm_locais,
                        "quantidade": int(por_fonte.get("OpenStreetMap", 0)),
                    },
                    {
                        "fonte": "material de apoio, Figura 14",
                        "descricao": "A Fatec Jacareí, na coordenada das notas de aula.",
                        "quantidade": int(por_fonte.get("material de apoio, Figura 14", 0)),
                    },
                    *_origens_das_residencias(por_fonte),
                ],
            },
            {
                "camada": "areas",
                "titulo": "Áreas",
                "origens": _origens_das_areas(lista_areas, osm_areas),
            },
        ],
    }


def gravar_metadados(conteudo: dict) -> None:
    texto = json.dumps(conteudo, ensure_ascii=False, indent=2)
    (SEMENTE / "metadados.json").write_text(texto + "\n", encoding="utf-8", newline="\n")


def main() -> None:
    SEMENTE.mkdir(parents=True, exist_ok=True)
    u = municipio()
    lista_areas = areas()
    lista_estabelecimentos = estabelecimentos(u.geometry.union_all(), lista_areas)
    gravar(u, "municipio")
    gravar(lista_areas, "areas")
    gravar(lista_estabelecimentos, "estabelecimentos")
    gravar_metadados(metadados(lista_areas, lista_estabelecimentos))
    contagem = lista_estabelecimentos["tipo"].value_counts().to_dict()
    print(f"Semente em {SEMENTE}: {len(lista_areas)} áreas e {contagem} estabelecimentos.")


if __name__ == "__main__":
    main()
