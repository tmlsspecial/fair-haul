/**
 * Published industry pay figures shown on the homepage until FAIR HAUL has enough of its own data.
 * These are GROSS pay figures (before taxes and deductions) reported by employers and carriers.
 * Update when new editions come out. Last checked: November 2026.
 */
export const INDUSTRY_PAY = [
  {
    value: "$73,639",
    unit: "/yr",
    weekly: "about $1,416/week",
    label: "Median for dry van OTR company drivers",
    detail: "For-hire truckload, irregular route, 2025. Northeast drivers led at just over $78,000.",
    source: "ATA Driver Compensation Study, 2026",
    url: "https://trucking.org/driver-compensation-study",
  },
  {
    value: "$58,640",
    unit: "/yr",
    weekly: "about $1,128/week",
    label: "Median for all tractor-trailer drivers",
    detail: "Heavy and tractor-trailer truck drivers across every industry, May 2025.",
    source: "U.S. Bureau of Labor Statistics",
    url: "https://www.bls.gov/ooh/transportation-and-material-moving/heavy-and-tractor-trailer-truck-drivers.htm",
  },
  {
    value: "81.8¢",
    unit: "/mile",
    weekly: "before taxes",
    label: "Average driver wage carriers paid per mile",
    detail: "Industry average for 2025, up 2.5% from 2024. Benefits are extra.",
    source: "ATRI Operational Costs of Trucking, 2026",
    url: "https://truckingresearch.org/2026/07/analysis-of-the-operational-costs-of-trucking-2026-update/",
  },
] as const;
