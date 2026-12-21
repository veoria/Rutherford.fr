// Pin all URLs. Never fetch caller-supplied client metadata or trust forwarded hosts.
export const issuer = 'https://rutherford.fr';
export const resource = issuer + '/mcp';
export const client = 'https://chatgpt.com/oauth/client.json';
export const callback = 'https://chatgpt.com/connector_platform_oauth_redirect';
export const scope = 'rutherford.crm.read';
export const metadataURL = issuer + '/.well-known/oauth-protected-resource/mcp';
export const privateAuth = { issuer, resource, scope, metadataURL };
export const teamAuth = {
  issuer: issuer + '/mcp/team',
  resource: issuer + '/mcp/team',
  scope: 'rutherford.team',
  metadataURL: metadataURL + '/team',
};

export function enabled() {
  return process.env.RUTHERFORD_MCP_ENABLED === 'true' && process.env.VERCEL_ENV === 'production';
}

export function accepts(req: Request) {
  return (
    enabled() && req.headers.get('host') === 'rutherford.fr' && req.headers.get('x-forwarded-proto') === 'https'
  );
}

export const privateHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Vercel-CDN-Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://chatgpt.com; style-src 'unsafe-inline'",
};

export const empty = (status: number) => new Response(null, { status, headers: privateHeaders });
export const json = (body: object, status = 200) => Response.json(body, { status, headers: privateHeaders });

export const resourceInfo = {
  resource,
  authorization_servers: [issuer],
  scopes_supported: [scope],
  resource_name: 'Rutherford & VEORIA CRM',
  bearer_methods_supported: ['header'],
};
export const issuerInfo = {
  issuer,
  authorization_endpoint: resource + '/authorize',
  token_endpoint: resource + '/token',
  revocation_endpoint: resource + '/revoke',
  scopes_supported: [scope],
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  revocation_endpoint_auth_methods_supported: ['none'],
  client_id_metadata_document_supported: true,
  authorization_response_iss_parameter_supported: true,
};

export function metadata(req: Request, body: object) {
  return accepts(req) ? json(body) : empty(404);
}

export const teamResourceInfo = {
  ...resourceInfo,
  resource: teamAuth.resource,
  authorization_servers: [teamAuth.issuer],
  scopes_supported: [teamAuth.scope],
  resource_name: 'CRM Équipe · Rutherford et VEORIA',
};
export const teamIssuerInfo = {
  ...issuerInfo,
  issuer: teamAuth.issuer,
  authorization_endpoint: teamAuth.resource + '/authorize',
  token_endpoint: teamAuth.resource + '/token',
  revocation_endpoint: teamAuth.resource + '/revoke',
  scopes_supported: [teamAuth.scope],
};
