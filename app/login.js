// Only the managed build uses Sites identity. Standalone builds require Access.
export const sitesLogin=typeof __QSAATHI_SITES__!=='undefined' && __QSAATHI_SITES__
export const portal='/'
export const method=sitesLogin?'ChatGPT':'email code'
export const signOut=sitesLogin?'/signout-with-chatgpt?return_to=%2F':'/cdn-cgi/access/logout'
export const signIn=path=>sitesLogin?'/signin-with-chatgpt?return_to='+encodeURIComponent(path):path
export const instructions=sitesLogin?'Sign in with the ChatGPT account matching the email below.':'Open the link, enter the email below and request a one-time code. Enter the code on the sign-in page.'
