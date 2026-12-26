export function assertAccess(access){if(!access||typeof access.bind!=="function"||typeof access.authorize!=="function")throw Error("Requester binding unavailable");}
export async function bindRequester(access,id){assertAccess(access);if(await access.bind(id)!==true)throw Error("Requester binding denied");}
export async function authorizeRequester(access,id){assertAccess(access);if(await access.authorize(id)!==true)throw Error("Access denied");}
