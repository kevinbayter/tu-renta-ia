# AG2025 — Calendario de vencimientos (se declara en 2026)

Decreto 2229 de 2023 (DUT 1625/2016, art. 1.6.1.13.2.15). Por **dos últimos dígitos** de la cédula/NIT. Sanción mínima extemporaneidad 2026: 10 UVT 2026 = $523.740.

| Dígitos | Fecha  | Dígitos | Fecha  |
| ------- | ------ | ------- | ------ |
| 01-02   | 12 ago | 51-52   | 17 sep |
| 03-04   | 13 ago | 53-54   | 18 sep |
| 05-06   | 14 ago | 55-56   | 21 sep |
| 07-08   | 18 ago | 57-58   | 22 sep |
| 09-10   | 19 ago | 59-60   | 23 sep |
| 11-12   | 20 ago | 61-62   | 24 sep |
| 13-14   | 21 ago | 63-64   | 25 sep |
| 15-16   | 24 ago | 65-66   | 28 sep |
| 17-18   | 25 ago | 67-68   | 01 oct |
| 19-20   | 26 ago | 69-70   | 02 oct |
| 21-22   | 27 ago | 71-72   | 05 oct |
| 23-24   | 28 ago | 73-74   | 06 oct |
| 25-26   | 31 ago | 75-76   | 07 oct |
| 27-28   | 01 sep | 77-78   | 08 oct |
| 29-30   | 02 sep | 79-80   | 09 oct |
| 31-32   | 03 sep | 81-82   | 13 oct |
| 33-34   | 04 sep | 83-84   | 14 oct |
| 35-36   | 07 sep | 85-86   | 15 oct |
| 37-38   | 08 sep | 87-88   | 16 oct |
| 39-40   | 09 sep | 89-90   | 19 oct |
| 41-42   | 10 sep | 91-92   | 20 oct |
| 43-44   | 11 sep | 93-94   | 21 oct |
| 45-46   | 14 sep | 95-96   | 22 oct |
| 47-48   | 15 sep | 97-98   | 23 oct |
| 49-50   | 16 sep | 99-00   | 26 oct |

## Plazos especiales — Decreto 1226 de 2026 (sismo del 10-ago-2026)

Verificado 2026-12-15. Parágrafo transitorio del art. 1.6.1.13.2.15 DUR, vigente desde el
19-ago-2026. Aplica a personas naturales cuyo domicilio fiscal en el RUT a **10-ago-2026**
esté en la jurisdicción de las seccionales Armenia (01), Cali (05), Manizales (10),
Palmira (15), Pereira (16), Popayán (17), Quibdó (18), Tuluá (21) y Buenaventura (35).
No aplica a Grandes Contribuyentes. Solo terminaciones 01 a 26; 27 a 00 conservan el
calendario ordinario. Fuente: https://normograma.dian.gov.co/dian/compilacion/docs/decreto_1226_2026.htm

| Dígitos | Fecha  | Dígitos | Fecha  |
| ------- | ------ | ------- | ------ |
| 01-02   | 27 oct | 15-16   | 06 nov |
| 03-04   | 28 oct | 17-18   | 09 nov |
| 05-06   | 29 oct | 19-20   | 10 nov |
| 07-08   | 30 oct | 21-22   | 11 nov |
| 09-10   | 03 nov | 23-24   | 12 nov |
| 11-12   | 04 nov | 25-26   | 13 nov |
| 13-14   | 05 nov |         |        |

El Decreto Legislativo 1419 de 2026 redujo la sanción al 15% en la zona de emergencia para
declaraciones presentadas hasta el 19-nov-2026: ya venció y el motor no la aplica.

En el motor: `plazosEspeciales` de `constantes/ag2025.ts`; la seccional sale de la casilla
12 del RUT y se pregunta en la revisión solo si la declaración ya está vencida.
