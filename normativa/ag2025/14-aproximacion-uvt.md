# Aproximaciones en las casillas 116 y 124 del 210

Contraste del 16 de diciembre de 2026 con el [Programa Ayuda Renta AG 2025 de la DIAN](https://micrositios.dian.gov.co/renta-personas-naturales-ag-2025/como-hacer-su-declaracion/), [archivo oficial](https://storagecdndian.blob.core.windows.net/site/Transaccional/PREVALIDADORES/Programa-Ayuda-Renta-DIAN-2025.zip). Se leyeron las fórmulas XML del libro V1.1 sin ejecutar macros. SHA-256 del ZIP consultado `ceffd8c44819b3618bb93ce2fb5da303f9272368c31ef3dba469f0c05a7f0675`.

- En la hoja «tarifa imporenta», B51 convierte la base a UVT y trunca a dos decimales. D50 a J50 seleccionan el tramo, truncan la tarifa sobre el exceso a dos decimales de UVT y suman las UVT fijas. K50 aproxima el resultado en pesos al millar más cercano. Formulario AK35 usa ese importe para la 116.
- B233 y E231 aplican las mismas dos truncaciones y la aproximación final al descuento del art. 254-1 sobre 107 + 108 − 118. Otros_Descuentos E31 incorpora el valor que se consolida en la 124.
- La UVT de TOPES C1 es $49.799. El código usa centésimas de UVT enteras para no truncar hacia abajo por imprecisión binaria de los porcentajes.

| Base        | Base en UVT truncada | Resultado en UVT | Pesos antes de aproximar | Resultado  |
| ----------- | -------------------- | ---------------- | ------------------------ | ---------- |
| $60.689.000 | 1.218,67             | 24,44            | $1.217.087,56            | $1.217.000 |
| $65.000.000 | 1.305,24             | 40,89            | $2.036.281,11            | $2.036.000 |
| $99.598.000 | 2.000,00             | 200,00           | $9.959.800               | $9.960.000 |

El primer valor conserva la referencia del proyecto. El segundo corrige el descuento de los ejemplos de la auditoría y el tercero muestra por qué truncar siempre al millar inferior falla. El libro es una ayuda de la DIAN para elaborar borradores. Sigue pendiente la comparación operativa con MUISCA.
