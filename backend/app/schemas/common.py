from typing import Annotated, Generic, List, Optional, TypeVar
from pydantic import BaseModel, BeforeValidator, ConfigDict

T = TypeVar("T")


def _parse_trimestre(v: object) -> Optional[str]:
    if v is None:
        return None
    if isinstance(v, int):
        return f"Q{v}"
    if isinstance(v, str) and v.isdigit():
        return f"Q{v}"
    return str(v)


def _parse_trimestre_default_q1(v: object) -> str:
    parsed = _parse_trimestre(v)
    return parsed if parsed is not None else "Q1"


TrimestreStr = Annotated[Optional[str], BeforeValidator(_parse_trimestre)]
TrimestreDefaultQ1 = Annotated[str, BeforeValidator(_parse_trimestre_default_q1)]


class SQLBaseSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class PaginatedResponse(BaseModel, Generic[T]):
    total: int
    page: Optional[int] = 1
    page_size: Optional[int] = None
    total_pages: Optional[int] = 1
    data: List[T]