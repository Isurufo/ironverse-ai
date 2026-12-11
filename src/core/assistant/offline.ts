import { COMPANY, PRODUCTS } from '@/config/products'
import { REFUSAL, REFUSAL_SI } from './knowledge'

const has = (words: Set<string>, ...keys: string[]) => keys.some((k) => words.has(k))

/** Keyword answers from products.ts, used when the online model is unreachable. */
export function offlineAnswer(question: string): string {
  const q = question.toLowerCase()
  const sinhala = /[\u0D80-\u0DFF]/.test(q)
  const words = new Set(q.match(/[a-z]+/g) ?? [])
  const flat = q.replace(/\s/g, '') // "north beam" -> "northbeam"
  const siNames: Record<string, string[]> = {
    'axis-hrm': ['ඇක්සිස්', 'එච් ආර් එම්'],
    plonio: ['ප්ලෝනියෝ'],
    repdesk: ['රෙප්ඩෙස්ක්'],
    northbeam: ['නෝර්ත්බීම්'],
  }
  const product = PRODUCTS.find((p) => {
    const name = p.name.toLowerCase()
    return (
      [p.id, ...name.split(' ')].some((k) => q.includes(k)) ||
      flat.includes(name.replace(/\s/g, '')) ||
      (sinhala && siNames[p.id]?.some((k) => q.includes(k)))
    )
  })
  if (product) {
    if (sinhala) {
      const summaries: Record<string, string> = {
        'axis-hrm': 'පුද්ගල තොරතුරු, පැමිණීම, නිවාඩු සහ ශ්‍රී ලංකාවේ EPF, ETF හා APIT වැටුප් කළමනාකරණය කරන HR සහ වැටුප් පද්ධතියකි.',
        plonio: 'ක්ෂුද්‍ර මූල්‍ය ආයතන සඳහා සාමාජිකයන්, ණය, අයකිරීම් සහ ණය කළඹේ තත්ත්වය කළමනාකරණය කරන පද්ධතියකි.',
        repdesk: 'බෙදාහැරීමේ ව්‍යාපාර සඳහා විකුණුම් නියෝජිතයන්ගේ ඇණවුම්, ගෙවීම් සහ හිඟ ණය කළමනාකරණය කරන පද්ධතියකි.',
        northbeam: 'පිරිසිදු කිරීමේ සහ ක්ෂේත්‍ර සේවා කණ්ඩායම් සඳහා රැකියා සැලසුම් කර, සේවා අවසන් වූ බවට සාක්ෂි කළමනාකරණය කරන මෙහෙයුම් වේදිකාවකි.',
      }
      return `${product.name}: ${summaries[product.id]}`
    }
    const feats = product.features.map((f) => f.title).join(', ')
    return `${product.name}: ${product.purpose} Features: ${feats}.`
  }
  if (
    has(words, 'contact', 'email', 'phone', 'whatsapp', 'reach', 'office', 'address', 'location') ||
    (sinhala && /සම්බන්ධ|අමතන්න|දුරකථන|විද්‍යුත් තැපෑල|ලිපිනය/.test(q))
  ) {
    if (sinhala)
      return `FocalID අමතන්න: විද්‍යුත් තැපෑල ${COMPANY.email}, දුරකථන ${COMPANY.phone}. කොළඹ කාර්යාලය: ${COMPANY.offices[0]}.`
    return `Email ${COMPANY.email}, phone ${COMPANY.phone}. Colombo office: ${COMPANY.offices[0]}.`
  }
  if (
    has(words, 'products', 'product', 'offer', 'sell', 'solutions', 'software') ||
    (sinhala && /නිෂ්පාදන|මොනවද|මොනවාද/.test(q))
  ) {
    if (sinhala)
      return `FocalID නිෂ්පාදන: ${PRODUCTS.map((p) => p.name).join(', ')}.`
    return `FocalID products: ${PRODUCTS.map((p) => `${p.name} (${p.tag.toLowerCase()})`).join(', ')}.`
  }
  if (
    has(words, 'focalid', 'company') || q.includes('focal id') ||
    (sinhala && /සමාගම|කරන්නේ/.test(q))
  ) {
    if (sinhala)
      return 'FocalID යනු කොළඹ පිහිටි agentic AI සහ software සමාගමකි. විකුණුම්, සහාය, HR, මූල්‍ය සහ මෙහෙයුම් ස්වයංක්‍රීය කිරීමට AI agents සහ software නිර්මාණය කරයි.'
    return `${COMPANY.blurb} ${COMPANY.facts.join(', ')}.`
  }
  if (has(words, 'hi', 'hello', 'hey') || (sinhala && /ආයුබෝවන්|හෙලෝ|හායි/.test(q)))
    return sinhala ? 'ආයුබෝවන්! FocalID සහ එහි නිෂ්පාදන ගැන මගෙන් අහන්න.' : 'Hello! Ask me about FocalID and its products.'
  return sinhala ? REFUSAL_SI : REFUSAL
}
