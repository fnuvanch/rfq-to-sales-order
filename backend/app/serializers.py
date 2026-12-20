from app.models import ExceptionItem, Quote, Rfq
from app.schemas import ExceptionOut, QuoteOut, RfqOut


def rfq_out(rfq: Rfq) -> RfqOut:
    return RfqOut.model_validate(rfq)


def quote_out(quote: Quote) -> QuoteOut:
    payload = QuoteOut.model_validate(quote)
    payload.customer_name = quote.customer.name if quote.customer else ""
    return payload


def exception_out(item: ExceptionItem) -> ExceptionOut:
    payload = ExceptionOut.model_validate(item)
    payload.po_number = item.purchase_order.po_number if item.purchase_order else ""
    return payload
