export function serializeOrder(order, { includeCustomer = false } = {}) {
  const raw = typeof order?.toJSON === 'function' ? order.toJSON() : { ...(order || {}) };
  const id = raw.id || (raw._id ? String(raw._id) : undefined);
  const result = { ...raw, id };
  delete result._id;

  if (result.customer !== undefined && result.customer !== null) {
    if (includeCustomer && typeof result.customer === 'object' && typeof result.customer.name === 'string') {
      result.customer = {
        id: String(result.customer._id || result.customer.id || ''),
        name: result.customer.name,
        email: result.customer.email || '',
        phone: result.customer.phone || '',
      };
    } else if (typeof result.customer === 'object') {
      result.customer = String(result.customer._id || result.customer.id || '');
    }
  }

  return result;
}

export default serializeOrder;
