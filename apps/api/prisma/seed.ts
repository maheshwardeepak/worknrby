// ============================================
// Worknrby Database Seed Script
// Seeds 14 job categories with subcategories and skills
// ============================================

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// 14 Categories for blue-collar/gig work in Jaipur
const categories = [
  {
    name: 'Delivery & Logistics',
    slug: 'delivery-logistics',
    displayOrder: 1,
    subcategories: [
      { name: 'Food Delivery', slug: 'food-delivery', skills: ['Bike Riding', 'Smartphone Usage', 'Navigation', 'Customer Service'] },
      { name: 'Package Delivery', slug: 'package-delivery', skills: ['Bike Riding', 'Package Handling', 'Navigation', 'Time Management'] },
      { name: 'Grocery Delivery', slug: 'grocery-delivery', skills: ['Bike Riding', 'Item Selection', 'Customer Service', 'Navigation'] },
    ],
  },
  {
    name: 'Retail & Sales',
    slug: 'retail-sales',
    displayOrder: 2,
    subcategories: [
      { name: 'Shop Assistant', slug: 'shop-assistant', skills: ['Customer Service', 'Cash Handling', 'Stock Management', 'Communication'] },
      { name: 'Sales Executive', slug: 'sales-executive', skills: ['Sales', 'Communication', 'Negotiation', 'Product Knowledge'] },
      { name: 'Billing Counter', slug: 'billing-counter', skills: ['Cash Handling', 'POS System', 'Basic Math', 'Customer Service'] },
    ],
  },
  {
    name: 'Office & Admin',
    slug: 'office-admin',
    displayOrder: 3,
    subcategories: [
      { name: 'Data Entry', slug: 'data-entry', skills: ['Typing', 'MS Excel', 'Attention to Detail', 'Computer Basics'] },
      { name: 'Receptionist', slug: 'receptionist', skills: ['Communication', 'Phone Etiquette', 'Customer Service', 'MS Office'] },
      { name: 'Office Boy', slug: 'office-boy', skills: ['Documentation', 'Errands', 'Organization', 'Communication'] },
    ],
  },
  {
    name: 'Hospitality & Food',
    slug: 'hospitality-food',
    displayOrder: 4,
    subcategories: [
      { name: 'Waiter/Server', slug: 'waiter-server', skills: ['Customer Service', 'Order Taking', 'Teamwork', 'Multitasking'] },
      { name: 'Cook/Helper', slug: 'cook-helper', skills: ['Cooking', 'Food Safety', 'Kitchen Hygiene', 'Time Management'] },
      { name: 'Housekeeping', slug: 'housekeeping', skills: ['Cleaning', 'Organization', 'Attention to Detail', 'Time Management'] },
    ],
  },
  {
    name: 'Security',
    slug: 'security',
    displayOrder: 5,
    subcategories: [
      { name: 'Security Guard', slug: 'security-guard', skills: ['Vigilance', 'Communication', 'Physical Fitness', 'Emergency Response'] },
      { name: 'Gate Keeper', slug: 'gate-keeper', skills: ['Visitor Management', 'Record Keeping', 'Communication', 'Vigilance'] },
    ],
  },
  {
    name: 'Driving',
    slug: 'driving',
    displayOrder: 6,
    subcategories: [
      { name: 'Car Driver', slug: 'car-driver', skills: ['Car Driving', 'Navigation', 'Vehicle Maintenance', 'Punctuality'] },
      { name: 'Auto Driver', slug: 'auto-driver', skills: ['Auto Driving', 'Navigation', 'Customer Service', 'Local Knowledge'] },
      { name: 'Truck Driver', slug: 'truck-driver', skills: ['Heavy Vehicle Driving', 'Long Distance', 'Vehicle Maintenance', 'Loading/Unloading'] },
    ],
  },
  {
    name: 'Construction & Labor',
    slug: 'construction-labor',
    displayOrder: 7,
    subcategories: [
      { name: 'General Labor', slug: 'general-labor', skills: ['Physical Strength', 'Tool Usage', 'Teamwork', 'Safety Awareness'] },
      { name: 'Mason Helper', slug: 'mason-helper', skills: ['Cement Mixing', 'Brick Laying', 'Tool Usage', 'Physical Strength'] },
      { name: 'Painter', slug: 'painter', skills: ['Painting', 'Surface Preparation', 'Color Mixing', 'Attention to Detail'] },
    ],
  },
  {
    name: 'Beauty & Wellness',
    slug: 'beauty-wellness',
    displayOrder: 8,
    subcategories: [
      { name: 'Salon Staff', slug: 'salon-staff', skills: ['Hair Cutting', 'Hair Styling', 'Customer Service', 'Hygiene'] },
      { name: 'Spa Therapist', slug: 'spa-therapist', skills: ['Massage', 'Customer Service', 'Hygiene', 'Relaxation Techniques'] },
    ],
  },
  {
    name: 'Healthcare Support',
    slug: 'healthcare-support',
    displayOrder: 9,
    subcategories: [
      { name: 'Nurse Assistant', slug: 'nurse-assistant', skills: ['Patient Care', 'Vital Signs', 'Hygiene', 'Communication'] },
      { name: 'Pharmacy Helper', slug: 'pharmacy-helper', skills: ['Medicine Knowledge', 'Inventory', 'Customer Service', 'Basic Math'] },
    ],
  },
  {
    name: 'Education & Tutoring',
    slug: 'education-tutoring',
    displayOrder: 10,
    subcategories: [
      { name: 'Home Tutor', slug: 'home-tutor', skills: ['Teaching', 'Subject Knowledge', 'Communication', 'Patience'] },
      { name: 'Coaching Staff', slug: 'coaching-staff', skills: ['Teaching', 'Class Management', 'Subject Knowledge', 'Communication'] },
    ],
  },
  {
    name: 'Technical & Repair',
    slug: 'technical-repair',
    displayOrder: 11,
    subcategories: [
      { name: 'Electrician', slug: 'electrician', skills: ['Wiring', 'Electrical Safety', 'Tool Usage', 'Problem Solving'] },
      { name: 'Plumber', slug: 'plumber', skills: ['Pipe Fitting', 'Leak Repair', 'Tool Usage', 'Problem Solving'] },
      { name: 'AC Technician', slug: 'ac-technician', skills: ['AC Installation', 'AC Repair', 'Gas Charging', 'Tool Usage'] },
      { name: 'Mobile Repair', slug: 'mobile-repair', skills: ['Screen Replacement', 'Software Fix', 'Hardware Repair', 'Diagnosis'] },
    ],
  },
  {
    name: 'Cleaning & Maintenance',
    slug: 'cleaning-maintenance',
    displayOrder: 12,
    subcategories: [
      { name: 'House Cleaner', slug: 'house-cleaner', skills: ['Cleaning', 'Organization', 'Time Management', 'Attention to Detail'] },
      { name: 'Gardener', slug: 'gardener', skills: ['Plant Care', 'Landscaping', 'Tool Usage', 'Physical Strength'] },
      { name: 'Pest Control', slug: 'pest-control', skills: ['Chemical Handling', 'Inspection', 'Treatment Application', 'Safety'] },
    ],
  },
  {
    name: 'Manufacturing & Factory',
    slug: 'manufacturing-factory',
    displayOrder: 13,
    subcategories: [
      { name: 'Machine Operator', slug: 'machine-operator', skills: ['Machine Operation', 'Quality Check', 'Safety', 'Attention to Detail'] },
      { name: 'Packaging', slug: 'packaging', skills: ['Packing', 'Labeling', 'Quality Check', 'Speed'] },
      { name: 'Warehouse Worker', slug: 'warehouse-worker', skills: ['Loading/Unloading', 'Inventory', 'Organization', 'Forklift'] },
    ],
  },
  {
    name: 'Creative & Media',
    slug: 'creative-media',
    displayOrder: 14,
    subcategories: [
      { name: 'Photographer', slug: 'photographer', skills: ['Photography', 'Lighting', 'Photo Editing', 'Equipment Handling'] },
      { name: 'Video Editor', slug: 'video-editor', skills: ['Video Editing', 'Software Knowledge', 'Creativity', 'Attention to Detail'] },
      { name: 'Content Writer', slug: 'content-writer', skills: ['Writing', 'Research', 'SEO', 'Communication'] },
    ],
  },
];

async function main() {
  console.log('🌱 Starting database seed...');

  // Clear existing data
  console.log('🗑️  Clearing existing data...');
  await prisma.skillEquivalence.deleteMany();
  await prisma.jobSkill.deleteMany();
  await prisma.seekerSkill.deleteMany();
  await prisma.skill.deleteMany();
  await prisma.skillSubcategory.deleteMany();
  await prisma.skillCategory.deleteMany();

  // Seed categories, subcategories, and skills
  console.log('📝 Seeding categories, subcategories, and skills...');
  for (const category of categories) {
    const createdCategory = await prisma.skillCategory.create({
      data: {
        name: category.name,
        slug: category.slug,
        displayOrder: category.displayOrder,
        isActive: true,
      },
    });

    for (let subIdx = 0; subIdx < category.subcategories.length; subIdx++) {
      const sub = category.subcategories[subIdx];
      const createdSub = await prisma.skillSubcategory.create({
        data: {
          name: sub.name,
          slug: sub.slug,
          displayOrder: subIdx + 1,
          categoryId: createdCategory.id,
        },
      });

      for (let skillIdx = 0; skillIdx < sub.skills.length; skillIdx++) {
        const skillName = sub.skills[skillIdx];
        const skillSlug = `${skillName.toLowerCase().replace(/\s+/g, '-')}-${createdSub.slug}`;
        await prisma.skill.create({
          data: {
            name: skillName,
            slug: skillSlug,
            isActive: true,
            categoryId: createdCategory.id,
            subcategoryId: createdSub.id,
          },
        });
      }
    }
    console.log(`✅ Created category: ${createdCategory.name}`);
  }

  console.log('✅ Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    // eslint-disable-next-line no-process-exit
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
