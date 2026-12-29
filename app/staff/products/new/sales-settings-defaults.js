import { parseWholeNumber } from './product-validation.js';

function text(value) {
  return String(value ?? '');
}

export function emptyProductSalesFields() {
  return {
    shipFee: '',
    shipAmount: '',
    islandFee: '',
    shipPeriod: '',
    shipMethod: '',
    returnFee: '',
    exchangeFee: '',
    asGuide: '',
  };
}

// 공통 기준의 기본 배송비 0원은 무료배송, 금액이 있으면 유료배송으로 연다.
export function productFieldsFromSalesSettings(settings = {}) {
  const fields = emptyProductSalesFields();
  const baseShipFee = text(settings.baseShipFee);
  const parsed = parseWholeNumber(baseShipFee);
  if (parsed.status === 'ok' && parsed.value === 0) {
    fields.shipFee = 'free';
  } else if (parsed.status === 'ok') {
    fields.shipFee = 'paid';
    fields.shipAmount = baseShipFee;
  }
  fields.islandFee = text(settings.islandFee);
  fields.shipPeriod = text(settings.shipPeriod);
  fields.shipMethod = text(settings.shipMethod);
  fields.returnFee = text(settings.returnFee);
  fields.exchangeFee = text(settings.exchangeFee);
  fields.asGuide = text(settings.asGuide);
  return fields;
}
