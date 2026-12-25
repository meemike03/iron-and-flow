import { isNative, shareBackup } from './native'

/** Saves a backup as a file: a download in browsers, the share sheet in the App Store app. */
export async function saveBackupFile(json) {
  const fileName = `iron-and-flow-backup-${new Date().toLocaleDateString('en-CA')}.json`
  if (isNative) {
    // Closing the share sheet without picking anything also lands here, and isn't a failure.
    await shareBackup(json, fileName).catch((e) => { if (!/cancel/i.test(e?.message || '')) throw e })
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
