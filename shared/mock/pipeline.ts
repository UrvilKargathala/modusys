import { pipelineStages, type PipelineStageKey } from "../constants/pipelineStages";

export type Customer = {
  id: string;
  name: string;
  prefix: string;
  firstName: string;
  lastName: string;
  srNo: number;
  customerCode: string;
  birthdayYear: string;
  mobile?: string;
  email?: string;
  gst?: string;
  city?: string;
  state?: string;
  postcode?: string;
  birthdayMonth?: string;
  birthdayDay?: string;
  architectId?: string;
  siteManagerId?: string;
  address: string;
  companyName?: string;
  stage: PipelineStageKey;
  completedStages?: string[];
  finalOfferLakh: number | null;
  assignee: string;
  lastActivity: string;
  daysInStage: number;
};

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

const surnames = [
  "Sharma", "Verma", "Kapoor", "Iyer", "Nair", "Menon", "Reddy", "Rao",
  "Gupta", "Malhotra", "Chatterjee", "Bose", "Desai", "Shah", "Patel",
  "Agarwal", "Singh", "Joshi", "Mehta", "Pillai",
];
const clientSuffix = ["Residence", "Interiors", "Apartment", "Villa", "Home"];
const cities = [
  "Bandra West, Mumbai", "Koramangala, Bengaluru", "Jubilee Hills, Hyderabad",
  "Anna Nagar, Chennai", "Salt Lake, Kolkata", "Baner, Pune",
  "Vasant Kunj, Delhi", "Satellite, Ahmedabad", "Indiranagar, Bengaluru",
  "Powai, Mumbai",
];
export const assignees = ["Priya Nair", "Rahul Verma", "Ananya Iyer", "Vikram Singh", "Karan Mehta"];

const stageCounts: Record<PipelineStageKey, number> = {
  "website-inquiry": 0,
  "upcoming-inquiry": 9,
  "inquiry-in-process": 7,
  design: 5,
  quotation: 32,
  "onsite-measurements": 3,
  "onsite-marking": 2,
  production: 4,
  "material-requirement-slip": 2,
  "ready-to-dispatch": 0,
  installation: 1,
  services: 0,
  "site-completed": 6,
  "cancel-order": 3,
};

const stagesWithOffers = new Set<PipelineStageKey>([
  "quotation", "onsite-measurements", "onsite-marking", "production",
  "material-requirement-slip", "ready-to-dispatch", "installation",
  "services", "site-completed", "cancel-order",
]);

function generateCustomers(): Customer[] {
  const customers: Customer[] = [];
  let counter = 1;

  for (const stage of pipelineStages) {
    const count = stageCounts[stage.key];
    for (let i = 0; i < count; i++) {
      const seq = counter;
      const id = `cust-${counter++}`;
      const cname = `${pick(surnames)} ${pick(clientSuffix)}`;
      const [cfirst, ...crest] = cname.split(" ");
      customers.push({
        id,
        name: cname,
        prefix: "",
        firstName: cfirst,
        lastName: crest.join(" "),
        srNo: seq,
        customerCode: `${cfirst[0] ?? ""}${(crest[0] ?? "")[0] ?? ""}`.toUpperCase(),
        birthdayYear: "",
        address: pick(cities),
        stage: stage.key,
        finalOfferLakh: stagesWithOffers.has(stage.key)
          ? Math.round((1.5 + rand() * 10.5) * 10) / 10
          : null,
        assignee: pick(assignees),
        lastActivity: new Date(Date.now() - Math.floor(rand() * 30) * 86400000).toISOString(),
        daysInStage: Math.floor(rand() * 45),
      });
    }
  }

  return customers;
}

export const mockCustomers: Customer[] = generateCustomers();

export function getPipelineCustomers(): Customer[] {
  return mockCustomers;
}

export { customerSortOptions, sortCustomers, type CustomerSortOption } from "../pipeline-sort";

export async function updateCustomerStage(
  customerId: string,
  nextStage: PipelineStageKey
): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 400));

  const customer = mockCustomers.find((c) => c.id === customerId);
  if (!customer) throw new Error("Customer not found");

  if (rand() < 0.1) {
    throw new Error("Failed to move customer — please try again.");
  }

  customer.stage = nextStage;
}
