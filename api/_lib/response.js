function baseHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, X-ONETV-App-Version, X-ONETV-Admin-Token, If-None-Match',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    ...extra
  };
}

exports.json = (statusCode, bodyObj, extraHeaders = {}) => {
  return {
    statusCode,
    headers: baseHeaders(extraHeaders),
    body: JSON.stringify(bodyObj ?? {})
  };
};

exports.noContent = (statusCode, extraHeaders = {}) => {
  return { statusCode, headers: baseHeaders(extraHeaders), body: '' };
};

