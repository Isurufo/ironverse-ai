/**
 * FocalID product content for the "Explore" section. Text comes from focalid.tech product pages;
 * keep it factual: no invented numbers. Demo figures elsewhere are labelled SAMPLE DATA.
 */
export type ProductId = 'axis-hrm' | 'plonio' | 'repdesk' | 'northbeam'

export interface Feature {
  title: string
  text: string
}

export interface Screen {
  src: string
  caption: string
}

export interface Product {
  id: ProductId
  name: string
  tag: string
  logo: string
  /** Tile background behind the logo (logos are PNG/SVG with their own shapes). */
  logoBg: string
  /** Highlight colour for this product on the hub, rail and product page. */
  accent: string
  purpose: string
  audience: string
  features: Feature[]
  /** Product screenshots for the holo gallery, main one first. None = a drawn logo card. */
  screens: Screen[]
  reference?: string
  url?: string
}

const art = `${import.meta.env.BASE_URL}art/products/`
const shot = (file: string, caption: string): Screen => ({ src: `${art}screens/${file}`, caption })

/** The products screen is laid out on this fixed stage (px) and scaled to fit the display. */
export const PRODUCTS_STAGE = { w: 1920, h: 1080 } as const

export const COMPANY = {
  name: 'FocalID Technologies (Pvt) Ltd',
  blurb:
    'An agentic AI and software company in Colombo, Sri Lanka. We build AI agents that automate sales, support, HR, finance and operations, and the cloud and mobile software they run on.',
  facts: ['10+ years in the industry', '3 SaaS products in production', '2 offices'],
  site: 'https://focalid.tech/',
  email: 'contact@focalid.tech',
  // focalid.tech: office line for calls; the WhatsApp number (+94 770 6500 99) takes messages only.
  phone: '+94 332 310 339',
  whatsapp: 'wa.me/94770650099',
  offices: [
    'Colombo: Hatch Works, 14 Sir Baron Jayatilaka Mawatha, Colombo 01',
    'Mirigama: No 39/03/03, Jayamanna Teras, Rendapola Junction',
  ],
  qr: `${art}qr-focalid.svg`,
}

export const PRODUCTS: Product[] = [
  {
    id: 'axis-hrm',
    name: 'AXIS HRM',
    tag: 'HR & PAYROLL',
    logo: `${art}axis-hrm.png`,
    logoBg: '#ffffff',
    accent: '#60a5fa',
    purpose:
      'An HR and payroll hub for people, attendance, leave and Sri Lankan payroll (EPF, ETF, APIT), on web and mobile.',
    audience: 'Growing companies that have outgrown spreadsheets for HR.',
    url: 'axis-hrm.app',
    screens: [
      shot('axis-hrm-suite.webp', 'Web, tablet and phone: one HR system on every screen'),
      shot('axis-hrm-dashboard.webp', 'Dashboard: who is in today and headcount by team'),
    ],
    features: [
      {
        title: 'Live attendance',
        text: 'Staff check in from their phones and managers see attendance in real time.',
      },
      {
        title: 'Leave & approvals',
        text: 'Employees request leave and approvals follow your department hierarchy.',
      },
      {
        title: 'Payroll & payslips',
        text: 'Payroll with EPF, ETF and APIT, and payslips for every employee.',
      },
      {
        title: 'HR letters & reports',
        text: 'Generate HR letters and reports without retyping data.',
      },
      { title: 'Mobile app', text: 'Everything above in a mobile app for staff on the move.' },
    ],
  },
  {
    id: 'plonio',
    name: 'Plonio',
    tag: 'MICROFINANCE',
    logo: `${art}plonio.png`,
    // The logo is transparent and its navy bar is weak on a dark tile, so it sits on white like AXIS.
    logoBg: '#ffffff',
    // Indigo from the logo ring, lightened a little so small text on the dark screen stays readable.
    accent: '#5b7cff',
    purpose:
      'A management system for microfinance institutions covering members, loans, collections and portfolio health.',
    audience: 'Microfinance institutions, credit co-operatives and lending societies.',
    screens: [],
    features: [
      {
        title: 'Member onboarding & KYC',
        text: 'Register members and keep their KYC records in one place.',
      },
      {
        title: 'Loans & approvals',
        text: 'Loan origination with multi-level approvals, including group and centre lending.',
      },
      {
        title: 'Field collections',
        text: 'An offline-capable app for field officers to collect repayments.',
      },
      { title: 'Portfolio health', text: 'Dashboards for PAR and arrears so problems show early.' },
      {
        title: 'Automatic accounting & SMS',
        text: 'Accounting entries post automatically, and SMS reminders go to members.',
      },
    ],
  },
  {
    id: 'repdesk',
    name: 'RepDesk',
    tag: 'FIELD SALES & CREDIT',
    logo: `${art}repdesk.png`,
    logoBg: 'transparent',
    accent: '#5eead4',
    purpose:
      'A web platform and Android rep app for distributors. Reps record collections and orders at the shop; the owner sees cash and overdue credit on one screen.',
    audience:
      'Independent distributors of FMCG, pharma, hardware and beverages that sell to shops on credit.',
    url: 'repdesk.focalid-exchange.com',
    screens: [
      shot('repdesk-overview.webp', 'Overview: orders, collections and overdue credit today'),
      shot('repdesk-cash-handover.jpg', "Cash handover: count each rep's cash at day end"),
    ],
    features: [
      {
        title: 'Payments at the shop',
        text: 'Record cash, cheque, transfer and LankaQR payments on the spot.',
      },
      { title: 'SMS receipts', text: 'Shops get an SMS receipt in English, Sinhala or Tamil.' },
      {
        title: 'Cheques & cash checks',
        text: 'Track post-dated cheques and check cash handovers.',
      },
      {
        title: 'Receivables & credit checks',
        text: 'Receivables ageing, and credit checks before an order is approved.',
      },
      { title: 'Works offline', text: 'Runs on 2G, Wi-Fi or no signal at all.' },
    ],
  },
  {
    id: 'northbeam',
    name: 'NorthBeam',
    tag: 'FIELD SERVICE',
    logo: `${art}northbeam.svg`,
    logoBg: 'transparent',
    accent: '#22d3ee',
    purpose:
      'An operations platform for cleaning and field service companies. The office plans jobs, workers run their day on a phone, and each finished job comes back with proof.',
    audience: 'Cleaning and field service companies with crews at client sites.',
    reference: 'Clean Craft, a cleaning company in Finland (cleancraft.fi)',
    screens: [
      shot('northbeam-dashboard.webp', "Dashboard: today's jobs on a map and crew on shift"),
    ],
    features: [
      {
        title: 'Jobs & recurring visits',
        text: 'Plan one-off and recurring visits and see the day on a live board.',
      },
      { title: 'Worker app', text: 'Workers run their day on a phone, and it works offline.' },
      {
        title: 'Proof on every job',
        text: 'Photo, video, sound or scan proof comes back with each finished job.',
      },
      { title: 'Location check', text: 'Confirm the worker is on site when the job starts.' },
      {
        title: 'Time & labour cost',
        text: 'Clock-in, labour cost, messaging and time-off requests in one place.',
      },
    ],
  },
]
