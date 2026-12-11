export const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Argentina", "Armenia",
  "Australia", "Austria", "Azerbaijan", "Bahrain", "Bangladesh", "Belarus", "Belgium",
  "Bolivia", "Bosnia", "Brazil", "Bulgaria", "Cambodia", "Cameroon", "Canada", "Chile",
  "China", "Colombia", "Congo", "Croatia", "Cuba", "Cyprus", "Czech Republic", "Denmark",
  "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Estonia", "Ethiopia", "Finland",
  "France", "Georgia", "Germany", "Ghana", "Greece", "Guatemala", "Honduras", "Hong Kong",
  "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy",
  "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kuwait", "Latvia", "Lebanon", "Libya",
  "Lithuania", "Luxembourg", "Malaysia", "Malta", "Mexico", "Moldova", "Morocco", "Mozambique",
  "Myanmar", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Nigeria", "Norway", "Oman",
  "Pakistan", "Palestine", "Panama", "Paraguay", "Peru", "Philippines", "Poland", "Portugal",
  "Qatar", "Romania", "Russia", "Rwanda", "Saudi Arabia", "Senegal", "Serbia", "Singapore",
  "Slovakia", "Slovenia", "Somalia", "South Africa", "South Korea", "Spain", "Sri Lanka",
  "Sudan", "Sweden", "Switzerland", "Syria", "Taiwan", "Tanzania", "Thailand", "Tunisia",
  "Turkey", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States",
  "Uruguay", "Uzbekistan", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe",
];

export const LANGUAGES = [
  "English",
  "Hindi",
  "Punjabi",
  "Haryanvi",
  "Marathi",
  "Gujarati",
  "Tamil",
  "Telugu",
  "Kannada",
  "Bengali",
  "Arabic",
];

export const INDUSTRIES = [
  "Accounting & Finance", "Advertising & Marketing", "Aerospace & Defense",
  "Agriculture & Farming", "Agritech", "Architecture & Design", "Artificial Intelligence & ML",
  "Automotive", "Aviation", "Banking & Financial Services", "Beauty & Personal Care",
  "Biotechnology", "Blockchain & Web3", "Broadcasting & Media", "Chemical",
  "Childcare & Early Education", "Civil Engineering", "Cloud Computing", "Construction",
  "Consulting", "Consumer Electronics", "Cybersecurity", "Dairy & Livestock",
  "Data Science & Analytics", "E-commerce", "Education & Training",
  "Electricians & Electrical Services", "Energy & Utilities", "Environmental Services",
  "Events & Entertainment", "Facility Management", "Fashion & Apparel",
  "Fisheries & Aquaculture", "Food & Beverage", "Forestry", "Funeral & Memorial Services",
  "Furniture & Woodworking", "Gaming", "Government & Public Sector", "Healthcare & Medical",
  "Hospitality & Tourism", "HVAC Services", "Import & Export", "Insurance", "Interior Design",
  "Internet & Technology", "Investment & Venture Capital", "IT Services & Consulting",
  "Journalism & Publishing", "Kitchen & Culinary Arts", "Landscaping & Horticulture",
  "Law & Legal Services", "Logistics & Supply Chain", "Luxury Goods", "Manufacturing",
  "Marine & Shipping", "Mining & Metals", "Music Industry", "Non-Profit & NGO", "Oil & Gas",
  "Packaging & Printing", "Pharmaceuticals", "Photography & Film", "Plumbing Services",
  "Public Relations", "Real Estate", "Recruitment & Staffing", "Renewable Energy", "Retail",
  "Security Services", "Semiconductor", "Skilled Trades & Craftsmanship",
  "Software Development", "Sports & Fitness", "Telecommunications", "Textile",
  "Transportation", "Travel & Airlines", "Veterinary", "Warehousing", "Waste Management",
  "Water Treatment & Supply", "Wellness & Spa", "Other",
];

export const JOB_TITLE_SUGGESTIONS = [
  "Software Engineer", "Frontend Developer", "Backend Developer", "Full Stack Developer",
  "React Developer", "Next.js Developer", "Node.js Developer", "Data Analyst",
  "Product Manager", "UI/UX Designer", "Accountant", "Sales Executive", "HR Manager",
  "Operations Manager", "Customer Support Executive", "Digital Marketing Specialist",
  "Site Engineer", "Civil Engineer", "Architect", "Store Manager", "Nurse", "Teacher",
];

export const JOB_TITLES_BY_INDUSTRY = {
  "Software Development": ["Software Engineer", "Frontend Developer", "Backend Developer", "Full Stack Developer", "Mobile App Developer", "DevOps Engineer", "QA Engineer"],
  "Internet & Technology": ["Full Stack Developer", "Product Manager", "UI/UX Designer", "Data Analyst", "Technical Support Engineer"],
  "Accounting & Finance": ["Accountant", "Chartered Accountant", "Financial Analyst", "Bookkeeper", "Tax Consultant"],
  Construction: ["Site Engineer", "Site Supervisor", "Foreman", "Mason", "Carpenter", "Welder", "General Construction Labour"],
  "Logistics & Supply Chain": ["Delivery Partner", "Logistics Driver", "Warehouse Helper", "Loader / Unloader", "Fleet Coordinator"],
  "Kitchen & Culinary Arts": ["Cook / Chef", "Kitchen Helper", "Line Cook", "Catering Staff", "Waiter"],
  "Security Services": ["Security Guard", "Security Supervisor", "CCTV Operator", "Bouncer"],
  "Electricians & Electrical Services": ["Electrician", "Wireman", "AC Technician", "Maintenance Technician"],
};

export const DEPARTMENT_SUGGESTIONS = [
  "Engineering", "Product", "Design", "Marketing", "Sales", "Finance",
  "Human Resources", "Operations", "Customer Support", "Administration",
  "Construction & Site Operations", "Warehouse & Logistics", "Fleet & Transportation",
  "Housekeeping", "Kitchen & Culinary", "Security", "Facilities Management",
];

export const WORK_TYPES = ["On-site", "Hybrid", "Remote"];

export const JOB_TYPES = [
  "Full-time",
  "Part-time",
  "Contract",
  "Freelance",
  "Internship",
  "Temporary",
];

export const SKILLED_ENGAGEMENT_TYPES = [
  { id: "Daily Wage", en: "Daily Wage", hi: "दैनिक मज़दूरी", desc: "Pay per day worked" },
  { id: "Monthly", en: "Monthly Job", hi: "मासिक नौकरी", desc: "Fixed monthly salary" },
  { id: "Per Task", en: "Per Task / Delivery", hi: "प्रति काम / डिलीवरी", desc: "Pay per trip or task" },
  { id: "Fixed Contract", en: "Fixed Contract", hi: "ठेका / कॉन्ट्रैक्ट", desc: "Lump sum for full work" },
  { id: "Labour Supply", en: "Labour Supply", hi: "लेबर सप्लाई", desc: "Team for set days" },
  { id: "AMC", en: "AMC / Maintenance", hi: "वार्षिक रखरखाव", desc: "Ongoing routine service" },
];

export const SKILLED_WORKER_ROLES = [
  { id: "Driver", en: "Driver", hi: "ड्राइवर", icon: "Car", industry: "Transportation" },
  { id: "Delivery Partner", en: "Delivery Partner", hi: "डिलीवरी पार्टनर", icon: "Bike", industry: "Logistics & Supply Chain" },
  { id: "Construction Labour", en: "Construction Labour", hi: "निर्माण मज़दूर", icon: "HardHat", industry: "Construction" },
  { id: "Mason", en: "Mason (Rajmistri)", hi: "राजमिस्त्री", icon: "Hammer", industry: "Construction" },
  { id: "Electrician", en: "Electrician", hi: "इलेक्ट्रीशियन", icon: "Zap", industry: "Electricians & Electrical Services" },
  { id: "Plumber", en: "Plumber", hi: "प्लंबर", icon: "Wrench", industry: "Plumbing Services" },
  { id: "Cook", en: "Cook / Chef", hi: "रसोइया / कुक", icon: "Utensils", industry: "Kitchen & Culinary Arts" },
  { id: "Maid / Housekeeping", en: "Maid / Cleaning", hi: "घरेलू सहायक / सफाई", icon: "Sparkles", industry: "Facility Management" },
  { id: "Security Guard", en: "Security Guard", hi: "सुरक्षा गार्ड", icon: "Shield", industry: "Security Services" },
  { id: "Warehouse Helper", en: "Warehouse / Loader", hi: "गोदाम / लोडर", icon: "Package", industry: "Warehousing" },
  { id: "Carpenter", en: "Carpenter", hi: "बढ़ई / कारपेंटर", icon: "Ruler", industry: "Furniture & Woodworking" },
  { id: "Other", en: "Other Worker", hi: "अन्य कामगार", icon: "UserPlus", industry: "Skilled Trades & Craftsmanship" },
];

export const SKILLED_PAY_UNITS = [
  { id: "Per Day", en: "Per Day", hi: "प्रति दिन" },
  { id: "Per Month", en: "Per Month", hi: "प्रति माह" },
  { id: "Per Hour", en: "Per Hour", hi: "प्रति घंटा" },
  { id: "Per Task", en: "Per Task / Trip", hi: "प्रति काम / ट्रिप" },
  { id: "Per Sq Ft", en: "Per Sq Ft", hi: "प्रति वर्ग फुट" },
  { id: "Negotiable", en: "Negotiable", hi: "बातचीत से" },
];

export const SKILLED_SHIFTS = [
  { id: "Day Shift (9 AM – 6 PM)", en: "Day Shift (9 AM – 6 PM)", hi: "दिन की शिफ्ट (9–6)" },
  { id: "Morning (6 AM – 2 PM)", en: "Morning (6 AM – 2 PM)", hi: "सुबह की शिफ्ट (6–2)" },
  { id: "Night Shift (8 PM – 6 AM)", en: "Night Shift (8 PM – 6 AM)", hi: "रात की शिफ्ट (8–6)" },
  { id: "12-Hour Duty", en: "12-Hour Duty", hi: "12 घंटे की ड्यूटी" },
  { id: "Flexible / Per Trip", en: "Flexible / Per Trip", hi: "लचीला समय" },
];

export const SKILLED_DURATIONS = [
  { id: "1 Day", en: "1 Day", hi: "1 दिन" },
  { id: "1 Week", en: "1 Week", hi: "1 सप्ताह" },
  { id: "1 Month", en: "1 Month", hi: "1 महीना" },
  { id: "3–6 Months", en: "3–6 Months", hi: "3–6 महीने" },
  { id: "Ongoing / Permanent", en: "Ongoing", hi: "स्थायी / लगातार" },
];

export const SKILLED_EXPERIENCE_OPTIONS = [
  { id: "No experience needed", en: "No experience needed", hi: "अनुभव ज़रूरी नहीं" },
  { id: "1–2 years", en: "1–2 years", hi: "1–2 साल" },
  { id: "3+ years", en: "3+ years", hi: "3+ साल" },
];

export const SKILLED_FACILITIES = [
  { id: "Free Food / Meals", en: "Food / Meals", hi: "खाना मुफ़्त" },
  { id: "Free Stay / Accommodation", en: "Accommodation / Stay", hi: "रहने की व्यवस्था" },
  { id: "Transport / Travel", en: "Transport / Travel", hi: "आने-जाने की सुविधा" },
  { id: "Weekly Off", en: "Weekly Off", hi: "साप्ताहिक छुट्टी" },
  { id: "Overtime Pay", en: "Overtime Pay", hi: "ओवरटाइम वेतन" },
  { id: "ESI / PF", en: "ESI / PF", hi: "ईएसआई / पीएफ" },
];

export const SKILLED_DOCUMENTS = [
  { id: "Government Photo ID", en: "Government ID", hi: "सरकारी पहचान पत्र" },
  { id: "Driving Licence", en: "Driving Licence", hi: "ड्राइविंग लाइसेंस" },
  { id: "Police Verification", en: "Police Verification", hi: "पुलिस वेरिफिकेशन" },
  { id: "Trade Certificate", en: "Trade Certificate", hi: "कार्य प्रमाण पत्र" },
];

export const CONTACT_METHODS = [
  { id: "in_app", en: "In-App Apply & Chat", hi: "ऐप में आवेदन और चैट" },
  { id: "call", en: "Direct Phone Call", hi: "सीधा फ़ोन कॉल" },
  { id: "whatsapp", en: "WhatsApp", hi: "व्हाट्सएप" },
];

export const EXP_LEVELS = [
  "Fresher / No Experience",
  "Entry Level (0-1 yr)",
  "Junior (1-2 yrs)",
  "Mid Level (2-5 yrs)",
  "Senior Level (5-8 yrs)",
  "Lead (8+ yrs)",
  "Manager",
  "Director",
];

export const EDUCATION_OPTIONS = [
  "Any / Not Required",
  "10th / 12th Pass",
  "Diploma / ITI",
  "Bachelor's Degree",
  "Master's Degree",
  "PhD / Doctorate",
];

export const NOTICE_PERIOD_OPTIONS = [
  "Immediate Joiner",
  "15 Days or less",
  "30 Days",
  "60 Days",
  "Flexible",
];

export const URGENCY_OPTIONS = ["Low", "Medium", "High", "Urgent"];

export const PAY_STRUCTURES = ["Salary Range", "Fixed", "Hourly", "Negotiable"];

export const CURRENCIES = [
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham" },
  { code: "SAR", symbol: "ر.س", name: "Saudi Riyal" },
  { code: "QAR", symbol: "ر.ق", name: "Qatari Riyal" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
];

export const ALL_PERKS = [
  "Health Insurance",
  "Paid Time Off",
  "Flexible Hours",
  "Remote Work",
  "Annual Bonus",
  "Meal Allowance",
  "Travel Allowance",
  "Phone & Internet",
  "Learning Budget",
  "Stock Options",
  "PF / Gratuity",
  "Relocation Support",
];