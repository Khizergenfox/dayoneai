export const ROLES = [
  "Product Manager",
  "Software Engineer",
  "Marketing Manager",
  "Designer (UX/UI)",
  "Data Analyst",
  "Project Manager",
  "Content Writer",
  "Sales Manager",
  "HR Manager",
  "Operations Manager",
  "Consultant",
  "Researcher",
  "Nurse / Healthcare",
  "Teacher / Educator",
  "Accountant / Finance",
  "Legal Professional",
  "Customer Success",
  "Executive / C-Suite",
  "Founder / Entrepreneur",
];

export const ROLE_SPECIALIZATIONS: Record<string, { value: string; label: string }[]> = {
  "Product Manager": [
    { value: "b2b_saas", label: "B2B SaaS" },
    { value: "consumer", label: "Consumer" },
    { value: "platform", label: "Platform" },
    { value: "data_analytics", label: "Data & Analytics" },
    { value: "growth", label: "Growth" },
  ],
  "Software Engineer": [
    { value: "frontend", label: "Frontend" },
    { value: "backend", label: "Backend" },
    { value: "fullstack", label: "Full-Stack" },
    { value: "devops", label: "DevOps / Infra" },
    { value: "ml_ai", label: "ML / AI" },
  ],
  "Marketing Manager": [
    { value: "content", label: "Content" },
    { value: "performance", label: "Performance / Paid" },
    { value: "brand", label: "Brand" },
    { value: "growth", label: "Growth" },
    { value: "product_marketing", label: "Product Marketing" },
  ],
  "Designer (UX/UI)": [
    { value: "ux_research", label: "UX Research" },
    { value: "product_design", label: "Product Design" },
    { value: "visual_brand", label: "Visual / Brand" },
    { value: "design_systems", label: "Design Systems" },
  ],
  "Data Analyst": [
    { value: "sql_excel", label: "SQL / Excel" },
    { value: "python_r", label: "Python / R" },
    { value: "bi_tools", label: "BI Tools (Tableau / PowerBI)" },
    { value: "ml_stats", label: "ML / Statistics" },
  ],
  "Project Manager": [
    { value: "agile", label: "Agile / Scrum" },
    { value: "waterfall", label: "Waterfall" },
    { value: "program", label: "Program Management" },
    { value: "technical_pm", label: "Technical PM" },
  ],
  "Content Writer": [
    { value: "technical", label: "Technical Writing" },
    { value: "copywriting", label: "Copywriting" },
    { value: "content_strategy", label: "Content Strategy" },
    { value: "seo", label: "SEO" },
  ],
  "Sales Manager": [
    { value: "enterprise", label: "Enterprise" },
    { value: "smb", label: "SMB" },
    { value: "inside_sales", label: "Inside Sales" },
    { value: "sales_ops", label: "Sales Ops" },
  ],
  "HR Manager": [
    { value: "recruiting", label: "Recruiting" },
    { value: "people_ops", label: "People Ops" },
    { value: "learning_dev", label: "L&D" },
    { value: "compensation", label: "Compensation" },
  ],
  "Operations Manager": [
    { value: "supply_chain", label: "Supply Chain" },
    { value: "business_ops", label: "Business Ops" },
    { value: "process", label: "Process Improvement" },
    { value: "it_ops", label: "IT Operations" },
  ],
  "Consultant": [
    { value: "strategy", label: "Strategy" },
    { value: "technology", label: "Technology" },
    { value: "management", label: "Management" },
    { value: "industry_specific", label: "Industry-Specific" },
  ],
  "Researcher": [
    { value: "academic", label: "Academic" },
    { value: "market_research", label: "Market Research" },
    { value: "ux_research", label: "UX Research" },
    { value: "policy", label: "Policy" },
  ],
  "Nurse / Healthcare": [
    { value: "clinical", label: "Clinical" },
    { value: "admin", label: "Admin" },
    { value: "telehealth", label: "Telehealth" },
    { value: "public_health", label: "Public Health" },
  ],
  "Teacher / Educator": [
    { value: "k12", label: "K-12" },
    { value: "higher_ed", label: "Higher Ed" },
    { value: "edtech", label: "EdTech" },
    { value: "corporate_training", label: "Corporate Training" },
  ],
  "Accountant / Finance": [
    { value: "tax", label: "Tax" },
    { value: "audit", label: "Audit" },
    { value: "fpa", label: "FP&A" },
    { value: "corporate_finance", label: "Corporate Finance" },
  ],
  "Legal Professional": [
    { value: "corporate", label: "Corporate" },
    { value: "litigation", label: "Litigation" },
    { value: "compliance", label: "Compliance" },
    { value: "ip_patent", label: "IP / Patent" },
  ],
  "Customer Success": [
    { value: "enterprise_cs", label: "Enterprise CS" },
    { value: "smb_cs", label: "SMB CS" },
    { value: "support", label: "Support" },
    { value: "onboarding_cs", label: "Onboarding" },
  ],
  "Executive / C-Suite": [
    { value: "ceo_coo", label: "CEO / COO" },
    { value: "cto_cio", label: "CTO / CIO" },
    { value: "cmo", label: "CMO" },
    { value: "cfo", label: "CFO" },
  ],
  "Founder / Entrepreneur": [
    { value: "pre_seed", label: "Pre-seed" },
    { value: "seed_series_a", label: "Seed / Series A" },
    { value: "growth_stage", label: "Growth Stage" },
    { value: "solo_lifestyle", label: "Solo / Lifestyle" },
  ],
};

export const INDUSTRIES = [
  "Tech / SaaS",
  "Healthcare",
  "Finance / Banking",
  "Education",
  "Marketing / Agency",
  "Retail / E-commerce",
  "Manufacturing",
  "Government",
  "Legal",
  "Real Estate",
  "Media / Entertainment",
  "Nonprofit",
  "Consulting",
  "Energy",
];

export const EXPERIENCE_LEVELS = [
  { value: "early", label: "Early Career", description: "0-2 years in your role" },
  { value: "mid", label: "Mid-Level", description: "3-6 years in your role" },
  { value: "senior", label: "Senior", description: "7-12 years in your role" },
  { value: "lead", label: "Leadership / Executive", description: "VP+, Director, or C-suite" },
] as const;

export const AI_LEVELS = [
  { value: "curious", label: "Curious Beginner", description: "I've heard about AI tools but haven't really used them" },
  { value: "experimenter", label: "Experimenter", description: "I've tried ChatGPT or similar a few times" },
  { value: "regular", label: "Regular User", description: "I use AI tools weekly for work tasks" },
  { value: "power_user", label: "Power User", description: "AI is part of my daily workflow — I prompt, automate, or build with AI" },
] as const;

export const AI_TOOLS = [
  "ChatGPT",
  "Claude",
  "Google Gemini",
  "GitHub Copilot",
  "Midjourney / DALL-E",
  "Notion AI",
  "Perplexity",
  "Canva AI",
  "Cursor",
  "Microsoft Copilot",
  "Other AI tools",
  "None yet",
];

export const GOALS = [
  { value: "save_time", label: "Save Time", description: "Automate repetitive tasks and work faster" },
  { value: "better_output", label: "Better Work", description: "Use AI to improve quality of my deliverables" },
  { value: "lead_ai", label: "Lead AI Initiatives", description: "Champion AI adoption in my team or org" },
  { value: "stay_relevant", label: "Stay Relevant", description: "Keep up so AI doesn't leave me behind" },
  { value: "career_growth", label: "Career Growth", description: "Add AI skills for promotions or new roles" },
  { value: "build_with_ai", label: "Build With AI", description: "Create AI-powered tools, products, or workflows" },
];

export const LEARNING_STYLES = [
  { value: "visual", label: "Visual", description: "Diagrams & comparisons" },
  { value: "reading", label: "Reading", description: "Detailed explanations" },
  { value: "hands_on", label: "Hands-on", description: "Try-it-now exercises" },
  { value: "video", label: "Video", description: "Watch & follow along" },
] as const;
