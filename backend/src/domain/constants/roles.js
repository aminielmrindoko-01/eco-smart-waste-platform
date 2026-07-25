/** @typedef {'citizen' | 'collector' | 'admin'} AppRole */

const ROLE_CODES = Object.freeze({
  CITIZEN: 'citizen',
  COLLECTOR: 'collector',
  ADMIN: 'admin',
});

/** Maps public API role names to DB role codes */
const API_ROLE_TO_DB = Object.freeze({
  citizen: 'citizen',
  collector: 'collector',
  admin: 'municipal_admin',
});

const DB_ROLE_TO_API = Object.freeze({
  citizen: 'citizen',
  collector: 'collector',
  municipal_admin: 'admin',
  supervisor: 'admin',
  recycling_company: 'admin',
});

function toApiRole(dbCode) {
  return DB_ROLE_TO_API[dbCode] || dbCode;
}

function toDbRole(apiRole) {
  const mapped = API_ROLE_TO_DB[apiRole];
  if (!mapped) {
    throw new Error(`Unsupported role: ${apiRole}`);
  }
  return mapped;
}

module.exports = {
  ROLE_CODES,
  API_ROLE_TO_DB,
  DB_ROLE_TO_API,
  toApiRole,
  toDbRole,
};
