"""Sistemas de referência de coordenadas usados pelo backend.

As geometrias são guardadas e trocadas com o frontend em latitude e longitude (WGS 84), que é o
que o Leaflet usa. As operações de conjunto rodam nessas coordenadas, e a área e o perímetro são
medidos no elipsoide (`geo.medidas`), sem projetar.

O SIRGAS 2000 / UTM zona 23S, a zona que cobre Jacareí, em metros, fica para construir
geometrias com distâncias em metros (o buffer da semente) e para as fixtures dos testes.
"""

CRS_GEOGRAFICO = "EPSG:4326"
CRS_METRICO = "EPSG:31983"
