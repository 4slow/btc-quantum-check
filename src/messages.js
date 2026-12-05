// User-facing text for each result, in English and Hebrew.

export const MESSAGES = {
  en: {
    status: {
      unused: ['Never used', 'This address has never received anything. Nothing to protect.'],
      empty: ['Empty', 'This address holds nothing now, so there is nothing to steal from it.'],
      hidden: ['Hidden', 'The public key has never been revealed on-chain. It stays hidden until you spend from this address.'],
      exposed_reused: ['Exposed', 'This address has spent before, so its public key is public, and it still holds coins. Move them to a fresh receive address.'],
      exposed_pending: ['Exposed (spending now)', 'A spend from this address is waiting for confirmation, which reveals the public key. Any coins left here should go to a fresh address.'],
      exposed_taproot: ['Exposed (Taproot)', 'Taproot addresses contain the public key itself, so it is visible even before any spend.'],
      unknown_type: ['Unknown address type', 'This tool does not know how this address type handles its keys.'],
    },
    error: {
      empty: 'No address given.',
      invalid_checksum: 'Not a valid address. Check for a typo.',
      unsupported: 'Only Bitcoin mainnet addresses (1…, 3…, bc1…) are supported.',
      api_error: 'The block explorer returned an error.',
      network_error: 'Could not reach the block explorer.',
    },
    type: { p2pkh: 'P2PKH (legacy)', p2sh: 'P2SH (script)', p2wpkh: 'P2WPKH (SegWit)', p2wsh: 'P2WSH (SegWit script)', p2tr: 'P2TR (Taproot)', witness_unknown: 'unknown witness version' },
    keyWasRevealed: 'Its public key was revealed when it spent.',
    balance: 'Balance',
    transactions: 'Transactions',
  },
  he: {
    status: {
      unused: ['לא בשימוש', 'הכתובת הזו מעולם לא קיבלה דבר. אין על מה להגן.'],
      empty: ['ריקה', 'אין בכתובת הזו כלום כרגע, ולכן אין מה לגנוב ממנה.'],
      hidden: ['מוסתר', 'המפתח הציבורי מעולם לא נחשף בבלוקצ\'יין. הוא נשאר מוסתר עד שתשלחו מהכתובת הזו.'],
      exposed_reused: ['חשוף', 'מהכתובת הזו כבר שלחו בעבר, כך שהמפתח הציבורי שלה גלוי, ועדיין יש בה מטבעות. העבירו אותם לכתובת קבלה חדשה.'],
      exposed_pending: ['חשוף (שליחה בתהליך)', 'שליחה מהכתובת הזו ממתינה לאישור, והיא חושפת את המפתח הציבורי. מטבעות שנשארו כאן כדאי להעביר לכתובת חדשה.'],
      exposed_taproot: ['חשוף (Taproot)', 'כתובות Taproot מכילות את המפתח הציבורי עצמו, ולכן הוא גלוי גם לפני שליחה.'],
      unknown_type: ['סוג כתובת לא מוכר', 'הכלי לא יודע איך סוג הכתובת הזה מטפל במפתחות.'],
    },
    error: {
      empty: 'לא הוזנה כתובת.',
      invalid_checksum: 'הכתובת לא תקינה. בדקו אם יש שגיאת הקלדה.',
      unsupported: 'נתמכות רק כתובות של רשת הביטקוין הראשית (1…, 3…, bc1…).',
      api_error: 'סייר הבלוקים החזיר שגיאה.',
      network_error: 'לא הצלחתי להגיע לסייר הבלוקים.',
    },
    type: { p2pkh: 'P2PKH (ישן)', p2sh: 'P2SH (סקריפט)', p2wpkh: 'P2WPKH (SegWit)', p2wsh: 'P2WSH (סקריפט SegWit)', p2tr: 'P2TR (Taproot)', witness_unknown: 'גרסת witness לא מוכרת' },
    keyWasRevealed: 'המפתח הציבורי שלה נחשף כששלחו ממנה.',
    balance: 'יתרה',
    transactions: 'עסקאות',
  },
};

export const EXPOSED = new Set(['exposed_reused', 'exposed_pending', 'exposed_taproot']);
