import io
from typing import Tuple
import pandas as pd


def dataframe_to_stream(
    df: pd.DataFrame,
    file_format: str,
    base_filename: str,
    sheet_name: str = "Reporte",
) -> Tuple[io.BytesIO, str, str]:
    """Convierte un DataFrame a un stream listo para StreamingResponse (xlsx o csv)."""
    output = io.BytesIO()
    fmt = file_format.lower()

    if fmt == "csv":
        csv_text = df.to_csv(index=False, encoding="utf-8-sig")
        output.write(csv_text.encode("utf-8-sig"))
        media_type = "text/csv; charset=utf-8-sig"
        filename = f"{base_filename}.csv"
    else:
        with pd.ExcelWriter(output, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name=sheet_name)
            worksheet = writer.sheets[sheet_name]
            for col in worksheet.columns:
                max_len = max(len(str(cell.value or "")) for cell in col)
                col_letter = col[0].column_letter
                worksheet.column_dimensions[col_letter].width = max(max_len + 3, 12)

        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        filename = f"{base_filename}.xlsx"

    output.seek(0)
    return output, media_type, filename