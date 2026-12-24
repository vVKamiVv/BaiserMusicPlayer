const decode = (value: string) => {
  try {
    // A '%' that was typed without encoding it stays as it is
    return decodeURIComponent(value.replace(/%(?![0-9a-f]{2})/gi, '%25'));
  } catch {
    return value;
  }
};

// Parsing the upstream authentication SOCK proxy URL
export const parseSocksUrl = (socksUrl: string) => {
  // Format: socks5://username:password@your_server_ip:port

  const url = URL.parse(socksUrl);
  if (!url) return null;
  return {
    host: url.hostname,
    port: parseInt(url.port, 10),
    type: url.protocol === 'socks5:' ? 5 : 4,
    username: decode(url.username),
    password: decode(url.password),
  };
};

// For the log
export const withoutCredentials = (proxyUrl: string) => {
  const url = URL.parse(proxyUrl);
  return url?.host ? `${url.protocol}//${url.host}` : '(not a valid address)';
};
