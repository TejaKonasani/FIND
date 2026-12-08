// Curated click-to-select career catalog (aligned with LinkedIn, Naukri, Indeed, Internshala)

export const COURSES = [
  { label: 'B.Tech / B.E', stream: 'engineering' },
  { label: 'B.Sc', stream: 'science' },
  { label: 'B.Com', stream: 'commerce' },
  { label: 'BBA', stream: 'management' },
  { label: 'BCA', stream: 'engineering' },
  { label: 'M.Tech / M.E', stream: 'engineering' },
  { label: 'MCA', stream: 'engineering' },
  { label: 'MBA / PGDM', stream: 'management' },
  { label: 'M.Sc', stream: 'science' },
  { label: 'B.A', stream: 'arts' },
  { label: 'M.Com', stream: 'commerce' },
  { label: 'Diploma / Polytechnic', stream: 'diploma' },
  { label: 'MBBS / BDS / B.Pharm', stream: 'medical' },
  { label: 'LLB / LLM', stream: 'law' },
  { label: '12th / Intermediate', stream: 'other' },
  { label: 'Other', stream: 'other' }
];

export const BRANCHES_BY_STREAM = {
  engineering: [
    'Computer Science (CSE)', 'AI & Machine Learning', 'Data Science', 'Information Technology (IT)',
    'Electronics & Communication (ECE)', 'Electrical & Electronics (EEE)', 'Mechanical Engineering',
    'Civil Engineering', 'Cybersecurity', 'Biotechnology', 'Chemical Engineering', 'Aerospace Engineering'
  ],
  science: [
    'Computer Science', 'Data Science & Statistics', 'Mathematics', 'Physics', 'Chemistry',
    'Biotechnology', 'Microbiology', 'Biochemistry', 'Electronics', 'Environmental Science'
  ],
  commerce: [
    'Accounting & Finance', 'Banking & Insurance', 'Taxation', 'E-Commerce',
    'Corporate Accounting', 'Financial Markets', 'Business Economics', 'General Commerce'
  ],
  management: [
    'Finance', 'Marketing', 'Human Resources (HR)', 'Business Analytics',
    'Operations & Supply Chain', 'International Business', 'Entrepreneurship', 'IT & Systems'
  ],
  arts: [
    'Economics', 'Psychology', 'English Literature', 'Mass Communication & Journalism',
    'Political Science', 'Design & Fine Arts', 'Sociology'
  ],
  diploma: [
    'Computer Engineering', 'Mechanical Engineering', 'Electrical Engineering',
    'Civil Engineering', 'Electronics', 'Automobile Engineering'
  ],
  medical: [
    'General Medicine', 'Pharmacy (B.Pharm / M.Pharm)', 'Dental (BDS)', 'Nursing', 'Physiotherapy', 'Biotech & Clinical Research'
  ],
  law: [
    'Corporate Law', 'Intellectual Property Law', 'Criminal Law', 'Constitutional Law', 'Taxation Law', 'Cyber Law'
  ],
  other: [
    'MPC (Maths, Physics, Chemistry)', 'BiPC (Biology, Physics, Chemistry)', 'CEC / Commerce', 'General / Other'
  ]
};

export const GRADUATION_YEARS = ['2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029'];

export const GRADUATION_STATUSES = [
  'Current Student',
  'Fresh Graduate (Fresher)',
  'Graduated Earlier',
  'Gap Year'
];

export const GAP_YEARS = ['None', '1 Year', '2 Years', '3+ Years'];

export const SCORE_PRESETS = [
  '9.0+ CGPA / 90%+',
  '8.0 - 8.9 CGPA / 80%+',
  '7.0 - 7.9 CGPA / 70%+',
  '6.0 - 6.9 CGPA / 60%+',
  'Prefer not to say'
];

export const EXPERIENCE_LEVELS = [
  'Fresher (0 Years)',
  '1 Internship Completed',
  '2+ Internships Completed',
  'Freelance / Open Source',
  '1-2 Years Work Experience'
];

export const SKILLS_BY_CATEGORY = {
  'Software & Web': [
    'Python', 'Java', 'JavaScript', 'TypeScript', 'C++', 'C', 'React', 'Node.js',
    'Next.js', 'Express.js', 'HTML/CSS', 'SQL', 'MongoDB', 'PostgreSQL', 'Git & GitHub', 'Docker', 'AWS', 'REST APIs'
  ],
  'Data & AI': [
    'Data Analysis', 'Machine Learning', 'Deep Learning', 'Pandas', 'NumPy', 'Power BI',
    'Tableau', 'Advanced Excel', 'R', 'TensorFlow', 'PyTorch', 'NLP', 'Prompt Engineering'
  ],
  'Core Engineering': [
    'AutoCAD', 'SolidWorks', 'MATLAB', 'ANSYS', 'PLC & SCADA', 'VLSI', 'Embedded Systems',
    'IoT', 'PCB Design', 'STAAD.Pro', 'CATIA', 'CNC Programming'
  ],
  'Commerce & Finance': [
    'Tally Prime', 'GST & Taxation', 'Financial Modeling', 'MS Excel', 'QuickBooks',
    'Zoho Books', 'Auditing', 'Corporate Finance', 'Equity Research', 'SAP FICO'
  ],
  'Marketing & Design': [
    'Digital Marketing', 'SEO / SEM', 'Google Ads', 'Meta Ads', 'Social Media Marketing',
    'Content Writing', 'Figma', 'Canva', 'Adobe Photoshop', 'UI/UX Design', 'Video Editing'
  ],
  'Office & Operations': [
    'MS Office', 'Google Workspace', 'CRM Tools', 'Project Management', 'Agile / Scrum',
    'Customer Support', 'HR Recruitment', 'Supply Chain'
  ]
};

export const CERTIFICATIONS = [
  'NPTEL Certification', 'AWS Cloud Practitioner', 'Google Data Analytics', 'Meta Frontend Developer',
  'Coursera Machine Learning', 'Microsoft Excel Specialist', 'Google Digital Marketing',
  'Tally Prime with GST', 'HackerRank / LeetCode Verified', 'AutoCAD Certified',
  'Cisco CCNA', 'None / Self-Taught'
];

export const SOFT_SKILLS = [
  'Communication', 'Problem Solving', 'Teamwork', 'Leadership',
  'Time Management', 'Analytical Thinking', 'Adaptability', 'Presentation Skills'
];

export const LANGUAGES = [
  'English', 'Hindi', 'Telugu', 'Tamil', 'Kannada',
  'Malayalam', 'Marathi', 'Bengali', 'Gujarati', 'Punjabi'
];

export const TARGET_ROLES_BY_STREAM = {
  engineering: [
    'Software Engineer Intern', 'Full Stack Developer', 'Frontend Developer', 'Backend Developer',
    'Data Analyst', 'AI / ML Intern', 'Python Developer', 'Java Developer',
    'Cloud / DevOps Intern', 'QA / Testing Engineer', 'UI/UX Designer', 'Product Analyst'
  ],
  science: [
    'Data Analyst', 'Research Intern', 'Lab Technician', 'Quality Control Analyst',
    'Biotech Intern', 'Software / Python Intern', 'Clinical Data Associate', 'Teaching / Content SME'
  ],
  commerce: [
    'Accounts Executive', 'Financial Analyst', 'Audit Intern', 'Taxation Associate',
    'Banking Operations', 'GST & Billing Executive', 'Business Analyst', 'MIS Executive'
  ],
  management: [
    'Management Trainee', 'Business Development Intern', 'Marketing Intern', 'Digital Marketing Executive',
    'HR Intern', 'Operations Executive', 'Product Management Intern', 'Financial Analyst'
  ],
  arts: [
    'Content Writer', 'Social Media Manager', 'HR Executive', 'PR & Communications Intern',
    'UI/UX Researcher', 'Journalism Intern', 'Market Research Analyst'
  ],
  diploma: [
    'Junior Engineer', 'CAD Designer', 'Maintenance Engineer', 'Field Service Technician',
    'IT Support Technician', 'Production Supervisor', 'Quality Inspector'
  ],
  medical: [
    'Junior Resident / Intern', 'Pharmacist', 'Clinical Research Associate', 'Medical Coding Executive',
    'Healthcare Operations', 'Quality Assurance (Pharma)'
  ],
  law: [
    'Legal Intern', 'Junior Advocate', 'Corporate Legal Associate', 'Compliance Analyst',
    'Contract Management Associate', 'IP Analyst'
  ],
  other: [
    'Customer Support Executive', 'Data Entry / Back Office', 'Sales Executive',
    'Digital Marketing Intern', 'Content Creator', 'Operations Intern'
  ]
};

export const LOCATIONS = [
  'Remote / WFH', 'Hyderabad', 'Bengaluru', 'Pune', 'Chennai',
  'Mumbai', 'Delhi NCR', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Kochi', 'Anywhere in India'
];

export const JOB_TYPES = ['internship', 'full-time', 'part-time', 'contract'];

export const WORK_MODES = ['remote', 'hybrid', 'offline'];

export const INDUSTRIES = [
  'IT & Software', 'Data & AI', 'Core Engineering', 'Finance & Banking',
  'Marketing & Media', 'Design & Creative', 'Healthcare & Pharma', 'Legal & Compliance', 'EdTech / E-Commerce'
];

export const SALARY_PRESETS = [
  'Any / Market Standard',
  '₹10k - ₹20k / month (Intern)',
  '₹20k+ / month (Intern)',
  '₹3 - 5 LPA',
  '₹6 - 10 LPA',
  '₹10+ LPA'
];

export const JOINING_OPTIONS = [
  'Immediate',
  'Within 15 Days',
  'Within 1 Month',
  'After Graduation'
];
