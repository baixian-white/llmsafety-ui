import { readonly, shallowRef } from 'vue'

// Local classroom prototype only. These identities are not server credentials.
const accounts = {
  teacher: { role: 'teacher', label: '教师', username: 'teacher1' },
  student: { role: 'student', label: '学生', username: 'student1', studentId: '001' },
  demo: { role: 'demo', label: '演示', username: 'yanshi' },
} as const
export type PortalRole = keyof typeof accounts
const key = 'wanan:portal:demo-role'

function restore() {
  try {
    const role = sessionStorage.getItem(key)
    if (role === 'teacher' || role === 'student' || role === 'demo') return accounts[role]
  } catch { /* Storage is optional for an in-memory demo. */ }
  return null
}

const current = shallowRef(restore())
export const portalUser = readonly(current)

function setRole(role: PortalRole | null) {
  current.value = role ? accounts[role] : null
  try {
    if (role) sessionStorage.setItem(key, role)
    else sessionStorage.removeItem(key)
  } catch { /* Keep the current role until the page is closed. */ }
}

export function signIn(role: PortalRole, username: string, password: string) {
  const account = accounts[role]
  const id = username.trim()
  const matches = id === account.username || (account.role === 'student' && id === account.studentId)
  if (!matches || password !== '123456') return false
  setRole(role)
  return true
}

export function signOut() {
  setRole(null)
}
