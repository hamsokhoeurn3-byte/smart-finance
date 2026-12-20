import { PrismaClient, category_type, BlogPostStatus } from "@prisma/client";

const prisma = new PrismaClient();

function makeId() {
  return "cat_" + Math.random().toString(36).slice(2, 11);
}

async function main() {
  // 1. Existing transaction categories (preserved)
  const categories = [
    ...["Salary", "Business", "Investment", "Other income"].map((name) => ({
      id: makeId(),
      name,
      type: category_type.INCOME,
    })),
    ...[
      "Food",
      "Transport",
      "Housing",
      "Shopping",
      "Bills",
      "Health",
      "Education",
      "Other expense",
    ].map((name) => ({ id: makeId(), name, type: category_type.EXPENSE })),
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: { name_type: { name: category.name, type: category.type } },
      update: {},
      create: category,
    });
  }
  console.log("Default transaction categories seeded.");

  // 2. Initial Blog Categories
  const blogCategories = [
    {
      name: "Budgeting & Expense Management",
      slug: "budgeting-expense-management",
      description:
        "Practical frameworks for tracking spending and building realistic monthly budgets.",
    },
    {
      name: "Saving & Financial Goals",
      slug: "saving-financial-goals",
      description:
        "Strategies to build emergency funds, automate savings, and hit milestones.",
    },
    {
      name: "Financial Education",
      slug: "financial-education",
      description:
        "Clear explanations of cash flow, net worth, and foundational personal finance concepts.",
    },
    {
      name: "Smart Finance Guides",
      slug: "smart-finance-guides",
      description:
        "Step-by-step guides to getting the most out of your Smart Finance workspace.",
    },
  ];

  const categoryMap: Record<string, string> = {};
  for (const bc of blogCategories) {
    const saved = await prisma.blogCategory.upsert({
      where: { slug: bc.slug },
      update: { name: bc.name, description: bc.description },
      create: bc,
    });
    categoryMap[bc.slug] = saved.id;
  }
  console.log("Default blog categories seeded.");

  // 3. Initial Published Blog Articles with generated editorial images
  const starterPosts = [
    {
      title: "The 50/30/20 Budget Rule: A Practical Monthly Blueprint",
      slug: "50-30-20-budget-rule-practical-monthly-blueprint",
      excerpt:
        "Learn how to divide your after-tax income across essentials, lifestyle wants, and savings goals so your monthly budget actually sticks.",
      featuredImage: "/images/blog/budgeting-guide.jpg",
      categoryId: categoryMap["budgeting-expense-management"],
      authorName: "Smart Finance Editorial",
      status: BlogPostStatus.PUBLISHED,
      isFeatured: true,
      readingTimeMinutes: 4,
      seoTitle: "The 50/30/20 Budget Rule Explained | Smart Finance Blog",
      seoDescription:
        "A practical guide to applying the 50/30/20 budgeting framework to manage expenses and grow savings every month.",
      publishedAt: new Date("2026-12-18T09:00:00Z"),
      content: `<h2>Why Simple Budgets Outperform Complex Spreadsheets</h2>
<p>Most people abandon budgeting within the first month—not because they lack discipline, but because tracking dozens of micro-categories quickly feels like a second job. The <strong>50/30/20 framework</strong> keeps your monthly plan effortless while still protecting your long-term goals.</p>
<h3>How the Three Buckets Work</h3>
<ul>
  <li><strong>50% Needs:</strong> Housing, utilities, groceries, transportation, insurance, and minimum debt payments.</li>
  <li><strong>30% Wants:</strong> Dining out, entertainment, hobbies, subscriptions, and discretionary upgrades.</li>
  <li><strong>20% Savings &amp; Goals:</strong> Emergency fund contributions, debt payoff above minimums, and long-term investments.</li>
</ul>
<blockquote>A budget isn&rsquo;t about restricting every purchase—it&rsquo;s about giving every dollar a clear purpose before the month begins.</blockquote>
<h2>Putting It Into Practice in Smart Finance</h2>
<p>Start by reviewing your last 30 days of completed transactions. Group recurring fixed costs first, set a realistic monthly cap for variable categories like groceries and dining, and review your net cash flow once a week. Small, consistent check-ins build lasting momentum.</p>`,
    },
    {
      title: "How to Build a 6-Month Emergency Fund Without Feeling Deprived",
      slug: "build-6-month-emergency-fund-without-deprivation",
      excerpt:
        "Break a daunting safety-net target into calm, achievable monthly milestones and protect your finances against unexpected expenses.",
      featuredImage: "/images/blog/saving-goals.jpg",
      categoryId: categoryMap["saving-financial-goals"],
      authorName: "Smart Finance Editorial",
      status: BlogPostStatus.PUBLISHED,
      isFeatured: false,
      readingTimeMinutes: 4,
      seoTitle: "How to Build a 6-Month Emergency Fund | Smart Finance Blog",
      seoDescription:
        "Step-by-step milestones to build a resilient emergency fund without sacrificing your quality of life.",
      publishedAt: new Date("2026-12-15T10:00:00Z"),
      content: `<h2>Start With Your Core Monthly Baseline</h2>
<p>Before setting a savings target, calculate only your <em>essential</em> monthly living expenses—rent or mortgage, utilities, food, healthcare, and transportation. An emergency fund doesn&rsquo;t need to cover luxury travel; it needs to keep life stable when surprises happen.</p>
<h3>Use Three Clear Milestones</h3>
<ol>
  <li><strong>Milestone 1 ($1,000 starter cushion):</strong> Covers common unexpected bills like car repairs or urgent medical visits.</li>
  <li><strong>Milestone 2 (3 months of essentials):</strong> Creates breathing room during job transitions or income dips.</li>
  <li><strong>Milestone 3 (6 months of essentials):</strong> Delivers full peace of mind and long-term resilience.</li>
</ol>
<blockquote>Automating a modest transfer on payday beats waiting to save whatever happens to be left at the end of the month.</blockquote>
<p>Keep your emergency savings in a separate, clearly labeled bank account inside Smart Finance so you never accidentally spend it alongside everyday cash.</p>`,
    },
    {
      title: "Understanding Cash Flow vs. Net Worth: Which Metric Matters Most?",
      slug: "understanding-cash-flow-vs-net-worth",
      excerpt:
        "Discover how monthly cash flow powers your daily stability while net worth tracks your long-term wealth trajectory.",
      featuredImage: "/images/blog/financial-education.jpg",
      categoryId: categoryMap["financial-education"],
      authorName: "Smart Finance Editorial",
      status: BlogPostStatus.PUBLISHED,
      isFeatured: false,
      readingTimeMinutes: 3,
      seoTitle: "Cash Flow vs. Net Worth Explained | Smart Finance Blog",
      seoDescription:
        "Learn the difference between cash flow and net worth and how tracking both gives you complete financial clarity.",
      publishedAt: new Date("2026-12-12T08:30:00Z"),
      content: `<h2>Two Lenses on the Same Financial Story</h2>
<p>If personal finance were a road trip, <strong>cash flow</strong> is your speedometer and <strong>net worth</strong> is the total distance you&rsquo;ve covered. Both matter, and tracking them together prevents blind spots.</p>
<h3>Cash Flow: Your Monthly Engine</h3>
<p>Net cash flow equals total income minus total expenses over a specific period. Consistently positive cash flow is what funds every future goal—from paying off balances to building investments.</p>
<h3>Net Worth: Your Long-Term Scorecard</h3>
<p>Net worth measures what you own (cash, bank accounts, savings, assets) minus what you owe. Reviewing it quarterly shows whether your daily habits are compounding in the right direction.</p>
<ul>
  <li>Focus on <strong>cash flow weekly</strong> to catch spending drift early.</li>
  <li>Review <strong>account balances monthly</strong> to celebrate steady progress.</li>
</ul>`,
    },
    {
      title: "Getting Started With Smart Finance: Your First 10 Minutes",
      slug: "getting-started-with-smart-finance-first-10-minutes",
      excerpt:
        "Set up your accounts, log your first transactions, and create monthly budgets in minutes with this step-by-step walkthrough.",
      featuredImage: "/images/blog/smart-finance-dashboard.jpg",
      categoryId: categoryMap["smart-finance-guides"],
      authorName: "Smart Finance Team",
      status: BlogPostStatus.PUBLISHED,
      isFeatured: false,
      readingTimeMinutes: 3,
      seoTitle: "Getting Started With Smart Finance | Official Guide",
      seoDescription:
        "A quick-start walkthrough for setting up accounts, categories, transactions, and monthly budgets in Smart Finance.",
      publishedAt: new Date("2026-12-10T09:00:00Z"),
      content: `<h2>Set Up a Clean Workspace From Day One</h2>
<p>Getting organized in Smart Finance takes less than ten minutes. Follow these four quick steps to turn your dashboard into a reliable financial command center.</p>
<ol>
  <li><strong>Add your accounts:</strong> Head to the Accounts page and add your primary Cash, Bank, and Digital Wallet accounts.</li>
  <li><strong>Record recent transactions:</strong> Log this week&rsquo;s income and expenses using the built-in categories.</li>
  <li><strong>Create monthly budgets:</strong> Set spending limits for your top 2–3 variable categories (like Food, Shopping, and Transport).</li>
  <li><strong>Check your Dashboard:</strong> Review your live income, expense, and net cash-flow totals at a glance.</li>
</ol>
<blockquote>Consistency beats perfection. Logging expenses takes seconds and pays off every time you make a big financial decision.</blockquote>`,
    },
  ];

  for (const post of starterPosts) {
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: {},
      create: post,
    });
  }
  console.log("Default blog articles seeded.");

  // 4. Initial Subscription Plans (approved prices)
  const starterPlans = [
    {
      slug: "free",
      name: "Free",
      description: "Essential tools to start tracking your personal income and expenses.",
      monthlyPrice: 0,
      yearlyPrice: 0,
      currency: "USD",
      isPopular: false,
      isActive: true,
      sortOrder: 1,
      featuresJson: JSON.stringify([
        "Up to 3 accounts (cash, bank, wallet)",
        "Unlimited income & expense transactions",
        "Up to 3 monthly budgets",
        "Basic dashboard cash-flow summary",
        "Standard built-in categories",
      ]),
    },
    {
      slug: "plus",
      name: "Plus",
      description: "Smart budgeting and insights for individuals building strong savings habits.",
      monthlyPrice: 5.99,
      yearlyPrice: 57.5,
      currency: "USD",
      isPopular: false,
      isActive: true,
      sortOrder: 2,
      featuresJson: JSON.stringify([
        "Up to 10 accounts & wallets",
        "Unlimited monthly budgets & alerts",
        "Automatic category spending breakdown",
        "Multi-currency display preferences",
        "Priority email support",
      ]),
    },
    {
      slug: "pro",
      name: "Pro",
      description: "Complete financial clarity, advanced reporting, and goal tracking for power users.",
      monthlyPrice: 11.99,
      yearlyPrice: 115,
      currency: "USD",
      isPopular: true,
      isActive: true,
      sortOrder: 3,
      featuresJson: JSON.stringify([
        "Unlimited accounts & wallets",
        "Unlimited budgets & automated tracking",
        "Advanced cash-flow & category analytics",
        "CSV & PDF financial report exports",
        "Savings goals & recurring bill tracking",
        "Priority support",
      ]),
    },
    {
      slug: "business",
      name: "Business",
      description: "Designed for freelancers, teams, and small businesses managing shared finances.",
      monthlyPrice: 24.99,
      yearlyPrice: 240,
      currency: "USD",
      isPopular: false,
      isActive: true,
      sortOrder: 4,
      featuresJson: JSON.stringify([
        "Everything in Pro included",
        "Multi-user & role-based admin controls",
        "Dedicated business expense categories",
        "Audit-ready export & compliance logs",
        "Dedicated onboarding & priority support",
      ]),
    },
  ];

  for (const plan of starterPlans) {
    await prisma.subscriptionPlan.upsert({
      where: { slug: plan.slug },
      update: {},
      create: plan,
    });
  }
  console.log("Default subscription plans seeded.");
}

main().finally(() => prisma.$disconnect());
