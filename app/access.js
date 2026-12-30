// The Sites gateway supplies authenticated identity. This check is for the platform owner only.
export function staff(headers,email){
 return !!email && !!headers.get('oai-authenticated-user-id') &&
 headers.get('oai-authenticated-user-email')?.toLowerCase()===email.toLowerCase()
}
