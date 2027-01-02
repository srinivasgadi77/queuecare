// Only the managed build uses Sites identity. Standalone builds require Access.
export const sitesLogin=typeof __QSAATHI_SITES__!=='undefined' && __QSAATHI_SITES__
export const portal='/'
export const method=sitesLogin?'ChatGPT':'email code'
export const signOut=sitesLogin?'/signout-with-chatgpt?return_to=%2F':'/cdn-cgi/access/logout'
export const signIn=path=>sitesLogin?'/signin-with-chatgpt?return_to='+encodeURIComponent(path):signOut
export const instructions=sitesLogin?'Sign in with the ChatGPT account matching the email below.':'Open the link, enter the email below and request a one-time code. Enter the code on the sign-in page.'

export function loginHelp(reason){
 if(reason==='owner')return 'Use the platform owner’s registered email. This account does not have Super Admin access.'
 if(!reason||reason==='session'||reason==='expired')return 'Your session is missing or expired. Sign out, then request a new code using your registered email.'
 return 'QSaathi could not verify your Cloudflare session. Contact the administrator with this reference — '+reason+'.'
}
