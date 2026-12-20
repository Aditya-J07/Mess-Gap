import crypto from 'node:crypto';
import type Database from 'better-sqlite3';

interface DemoRestaurantSeed {
  id: string;
  name: string;
  cuisine: string;
  area: string;
  distance_km: number;
  delivery_mins: number;
  rating: number;
  is_pure_veg: number;
  offer_text: string;
  image_url: string;
  avg_cost_for_one: number;
  tags: string[];
  items: Array<{
    id: string;
    name: string;
    description: string;
    price_inr: number;
    is_veg: number;
    meal_types: string[];
    cuisine: string;
    image_url: string;
    tags: string[];
  }>;
}

export const DEMO_RESTAURANTS: DemoRestaurantSeed[] = [
  {
    id: 'rest-annapurna-tiffin',
    name: 'Annapurna Campus Tiffins',
    cuisine: 'South Indian',
    area: 'Gate 2 Road',
    distance_km: 0.8,
    delivery_mins: 22,
    rating: 4.4,
    is_pure_veg: 1,
    offer_text: '₹25 OFF above ₹129 (Demo)',
    image_url: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=80',
    avg_cost_for_one: 110,
    tags: ['Pure Veg', 'Budget Friendly', 'Fast Delivery'],
    items: [
      {
        id: 'food-masala-dosa-combo',
        name: 'Ghee Masala Dosa + Filter Coffee',
        description: 'Crisp roasted dosa with spiced potato masala, coconut chutney & sambar.',
        price_inr: 115,
        is_veg: 1,
        meal_types: ['Breakfast', 'Snacks', 'Dinner'],
        cuisine: 'South Indian',
        image_url: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80',
        tags: ['Bestseller', 'Light']
      },
      {
        id: 'food-idli-vada-plate',
        name: 'Mini Idli & Medu Vada Plate',
        description: '4 soft steamed idlis with 1 crispy medu vada and piping hot sambar.',
        price_inr: 85,
        is_veg: 1,
        meal_types: ['Breakfast', 'Snacks'],
        cuisine: 'South Indian',
        image_url: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80',
        tags: ['Under ₹100', 'Comfort']
      },
      {
        id: 'food-curd-rice-bowl',
        name: 'Temple Style Curd Rice Bowl',
        description: 'Tempered curd rice with pomegranate, curry leaves & mango pickle.',
        price_inr: 95,
        is_veg: 1,
        meal_types: ['Lunch', 'Dinner'],
        cuisine: 'South Indian',
        image_url: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80',
        tags: ['Under ₹100', 'Gentle on Stomach']
      }
    ]
  },
  {
    id: 'rest-punjab-dhaba-express',
    name: 'Hostel Gate Dhaba Express',
    cuisine: 'North Indian',
    area: 'Knowledge Park',
    distance_km: 1.2,
    delivery_mins: 28,
    rating: 4.3,
    is_pure_veg: 0,
    offer_text: 'Free Raita on Thalis (Demo)',
    image_url: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80',
    avg_cost_for_one: 145,
    tags: ['Filling Meals', 'Student Favorite'],
    items: [
      {
        id: 'food-rajma-chawal-bowl',
        name: 'Homestyle Rajma Chawal Bowl',
        description: 'Slow-cooked Jammu rajma over steamed basmati rice with kachumber.',
        price_inr: 129,
        is_veg: 1,
        meal_types: ['Lunch', 'Dinner'],
        cuisine: 'North Indian',
        image_url: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80',
        tags: ['High Protein', 'Comfort']
      },
      {
        id: 'food-paneer-bhurji-roti',
        name: 'Paneer Bhurji + 3 Butter Rotis',
        description: 'Scrambled cottage cheese tossed with onions, tomatoes & 3 phulkas.',
        price_inr: 149,
        is_veg: 1,
        meal_types: ['Lunch', 'Dinner'],
        cuisine: 'North Indian',
        image_url: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80',
        tags: ['₹150 Budget', 'Protein Rich']
      },
      {
        id: 'food-egg-curry-rice',
        name: 'Dhaba Egg Curry & Jeera Rice',
        description: '2 boiled eggs simmered in spiced onion-tomato gravy with jeera rice.',
        price_inr: 139,
        is_veg: 0,
        meal_types: ['Lunch', 'Dinner'],
        cuisine: 'North Indian',
        image_url: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80',
        tags: ['Eggetarian', 'Filling']
      }
    ]
  },
  {
    id: 'rest-nizam-biryani-box',
    name: 'Nizam Student Biryani Box',
    cuisine: 'Biryani',
    area: 'Main Market',
    distance_km: 1.6,
    delivery_mins: 30,
    rating: 4.5,
    is_pure_veg: 0,
    offer_text: '20% OFF up to ₹40 (Demo)',
    image_url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
    avg_cost_for_one: 155,
    tags: ['Biryani', 'Late Night'],
    items: [
      {
        id: 'food-chicken-dum-biryani-mini',
        name: 'Hyderabadi Chicken Dum Biryani (Mini)',
        description: 'Fragrant saffron basmati rice layered with marinated chicken & mirchi ka salan.',
        price_inr: 149,
        is_veg: 0,
        meal_types: ['Lunch', 'Dinner'],
        cuisine: 'Biryani',
        image_url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
        tags: ['Bestseller', '₹150 Budget']
      },
      {
        id: 'food-paneer-tikka-biryani',
        name: 'Smoky Paneer Tikka Biryani',
        description: 'Chargrilled paneer cubes layered with spiced dum rice and mint raita.',
        price_inr: 145,
        is_veg: 1,
        meal_types: ['Lunch', 'Dinner'],
        cuisine: 'Biryani',
        image_url: 'https://images.unsplash.com/photo-1642821373181-696a54913e93?auto=format&fit=crop&w=800&q=80',
        tags: ['Veg', 'Aromatic']
      }
    ]
  },
  {
    id: 'rest-wok-and-roll',
    name: 'Campus Wok & Roll',
    cuisine: 'Chinese & Rolls',
    area: 'Tech Plaza',
    distance_km: 1.0,
    delivery_mins: 24,
    rating: 4.2,
    is_pure_veg: 0,
    offer_text: 'Flat ₹20 OFF on Bowls (Demo)',
    image_url: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80',
    avg_cost_for_one: 130,
    tags: ['Quick Bites', 'Rolls', 'Evening'],
    items: [
      {
        id: 'food-paneer-kathi-roll',
        name: 'Double Paneer Tikka Kathi Roll',
        description: 'Flaky laccha paratha wrapped around tandoori paneer, onions & mint mayo.',
        price_inr: 119,
        is_veg: 1,
        meal_types: ['Snacks', 'Dinner'],
        cuisine: 'Chinese & Rolls',
        image_url: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80',
        tags: ['On the Go', 'Veg']
      },
      {
        id: 'food-veg-hakka-manchurian',
        name: 'Veg Hakka Noodles + Manchurian Bowl',
        description: 'Wok-tossed noodles paired with crispy veg Manchurian balls in garlic gravy.',
        price_inr: 135,
        is_veg: 1,
        meal_types: ['Snacks', 'Dinner'],
        cuisine: 'Chinese & Rolls',
        image_url: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80',
        tags: ['Student Favorite', 'Combo']
      },
      {
        id: 'food-chicken-egg-roll',
        name: 'Kolkata Chicken Egg Roll',
        description: 'Street-style egg-coated paratha stuffed with spiced chicken & lime.',
        price_inr: 129,
        is_veg: 0,
        meal_types: ['Snacks', 'Dinner'],
        cuisine: 'Chinese & Rolls',
        image_url: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
        tags: ['High Protein', 'Quick']
      }
    ]
  },
  {
    id: 'rest-fit-bowl-co',
    name: 'GreenSpoon Student Bowls',
    cuisine: 'Healthy & Bowls',
    area: 'Library Lane',
    distance_km: 0.6,
    delivery_mins: 18,
    rating: 4.6,
    is_pure_veg: 1,
    offer_text: 'Zero Packaging Fee (Demo)',
    image_url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
    avg_cost_for_one: 165,
    tags: ['Healthy', 'High Protein', 'Pure Veg'],
    items: [
      {
        id: 'food-sprouts-quinoa-bowl',
        name: 'Peri-Peri Paneer & Sprouts Power Bowl',
        description: 'Grilled paneer, moong sprouts, roasted corn, herbed rice & yogurt dip.',
        price_inr: 169,
        is_veg: 1,
        meal_types: ['Lunch', 'Dinner'],
        cuisine: 'Healthy & Bowls',
        image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
        tags: ['High Protein', 'Healthy']
      },
      {
        id: 'food-poha-chilla-breakfast',
        name: 'Indori Poha + Moong Dal Chilla',
        description: 'Light flattened rice with peanuts & sev plus 2 protein-rich moong chillas.',
        price_inr: 99,
        is_veg: 1,
        meal_types: ['Breakfast', 'Snacks'],
        cuisine: 'Healthy & Bowls',
        image_url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
        tags: ['Under ₹100', 'Breakfast']
      }
    ]
  }
];

export function seedDemoCatalog(db: Database.Database): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM demo_restaurants').get() as { cnt: number };
  if (countRow.cnt > 0) {
    return;
  }

  const insertRestaurant = db.prepare(`
    INSERT INTO demo_restaurants (
      id, name, cuisine, area, distance_km, delivery_mins, rating,
      is_pure_veg, offer_text, image_url, avg_cost_for_one, tags_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertItem = db.prepare(`
    INSERT INTO demo_food_items (
      id, restaurant_id, name, description, price_inr, is_veg,
      meal_types_json, cuisine, image_url, is_available, tags_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const tx = db.transaction(() => {
    for (const rest of DEMO_RESTAURANTS) {
      insertRestaurant.run(
        rest.id,
        rest.name,
        rest.cuisine,
        rest.area,
        rest.distance_km,
        rest.delivery_mins,
        rest.rating,
        rest.is_pure_veg,
        rest.offer_text,
        rest.image_url,
        rest.avg_cost_for_one,
        JSON.stringify(rest.tags)
      );

      for (const item of rest.items) {
        insertItem.run(
          item.id,
          rest.id,
          item.name,
          item.description,
          item.price_inr,
          item.is_veg,
          JSON.stringify(item.meal_types),
          item.cuisine,
          item.image_url,
          JSON.stringify(item.tags)
        );
      }
    }
  });

  tx();
}

const DEFAULT_WEEKLY_MENU: Array<{
  day_of_week: string;
  meal_type: 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';
  title: string;
  timing_label: string;
  items: Array<{ name: string; category: string; is_veg: number; calories_est: number }>;
}> = [
  {
    day_of_week: 'Monday',
    meal_type: 'Breakfast',
    title: 'Aloo Paratha & Curd',
    timing_label: '7:30 AM – 9:30 AM',
    items: [
      { name: 'Aloo Paratha (2 pcs)', category: 'Main', is_veg: 1, calories_est: 420 },
      { name: 'Plain Curd & Pickle', category: 'Side', is_veg: 1, calories_est: 120 },
      { name: 'Masala Chai', category: 'Beverage', is_veg: 1, calories_est: 90 }
    ]
  },
  {
    day_of_week: 'Monday',
    meal_type: 'Lunch',
    title: 'Rajma, Jeera Rice & Bhindi',
    timing_label: '12:30 PM – 2:30 PM',
    items: [
      { name: 'Rajma Masala', category: 'Main', is_veg: 1, calories_est: 260 },
      { name: 'Jeera Rice & 3 Rotis', category: 'Staple', is_veg: 1, calories_est: 380 },
      { name: 'Bhindi Fry', category: 'Side', is_veg: 1, calories_est: 140 }
    ]
  },
  {
    day_of_week: 'Monday',
    meal_type: 'Snacks',
    title: 'Samosa & Tea',
    timing_label: '5:00 PM – 6:15 PM',
    items: [
      { name: 'Punjabi Samosa (1 pc)', category: 'Snack', is_veg: 1, calories_est: 240 },
      { name: 'Ginger Chai', category: 'Beverage', is_veg: 1, calories_est: 90 }
    ]
  },
  {
    day_of_week: 'Monday',
    meal_type: 'Dinner',
    title: 'Lauki Sabzi, Dal Tadka & Roti',
    timing_label: '7:45 PM – 9:30 PM',
    items: [
      { name: 'Lauki Chana Sabzi', category: 'Main', is_veg: 1, calories_est: 190 },
      { name: 'Yellow Dal Tadka', category: 'Dal', is_veg: 1, calories_est: 210 },
      { name: 'Tawa Roti (4 pcs) & Rice', category: 'Staple', is_veg: 1, calories_est: 360 }
    ]
  },
  {
    day_of_week: 'Tuesday',
    meal_type: 'Breakfast',
    title: 'Poha, Jalebi & Sprouts',
    timing_label: '7:30 AM – 9:30 AM',
    items: [
      { name: 'Kanda Poha', category: 'Main', is_veg: 1, calories_est: 280 },
      { name: 'Boiled Black Chana', category: 'Protein', is_veg: 1, calories_est: 130 }
    ]
  },
  {
    day_of_week: 'Tuesday',
    meal_type: 'Lunch',
    title: 'Kadhi Pakora & Rice',
    timing_label: '12:30 PM – 2:30 PM',
    items: [
      { name: 'Punjabi Kadhi Pakora', category: 'Main', is_veg: 1, calories_est: 290 },
      { name: 'Steamed Rice & Roti', category: 'Staple', is_veg: 1, calories_est: 350 }
    ]
  },
  {
    day_of_week: 'Tuesday',
    meal_type: 'Dinner',
    title: 'Tinda Masala & Moong Dal',
    timing_label: '7:45 PM – 9:30 PM',
    items: [
      { name: 'Tinda Masala', category: 'Main', is_veg: 1, calories_est: 170 },
      { name: 'Moong Dal Fry', category: 'Dal', is_veg: 1, calories_est: 200 }
    ]
  },
  {
    day_of_week: 'Wednesday',
    meal_type: 'Dinner',
    title: 'Paneer Butter Masala / Egg Curry',
    timing_label: '7:45 PM – 9:30 PM',
    items: [
      { name: 'Paneer Butter Masala', category: 'Main', is_veg: 1, calories_est: 340 },
      { name: 'Homestyle Egg Curry', category: 'Main', is_veg: 0, calories_est: 280 },
      { name: 'Butter Roti & Pulao', category: 'Staple', is_veg: 1, calories_est: 380 }
    ]
  },
  {
    day_of_week: 'Thursday',
    meal_type: 'Dinner',
    title: 'Aloo Gobi & Masoor Dal',
    timing_label: '7:45 PM – 9:30 PM',
    items: [
      { name: 'Aloo Gobi Dry', category: 'Main', is_veg: 1, calories_est: 220 },
      { name: 'Masoor Dal & Rice', category: 'Dal', is_veg: 1, calories_est: 310 }
    ]
  },
  {
    day_of_week: 'Friday',
    meal_type: 'Dinner',
    title: 'Chole Bhature / Pulao',
    timing_label: '7:45 PM – 9:30 PM',
    items: [
      { name: 'Pindi Chole', category: 'Main', is_veg: 1, calories_est: 290 },
      { name: 'Bhature (2 pcs)', category: 'Staple', is_veg: 1, calories_est: 420 }
    ]
  },
  {
    day_of_week: 'Saturday',
    meal_type: 'Dinner',
    title: 'Khichdi, Chokha & Papad',
    timing_label: '7:45 PM – 9:30 PM',
    items: [
      { name: 'Dal Khichdi', category: 'Main', is_veg: 1, calories_est: 310 },
      { name: 'Aloo Chokha & Papad', category: 'Side', is_veg: 1, calories_est: 160 }
    ]
  },
  {
    day_of_week: 'Sunday',
    meal_type: 'Dinner',
    title: 'Special Veg Pulao & Gulab Jamun',
    timing_label: '7:45 PM – 9:30 PM',
    items: [
      { name: 'Matar Paneer Pulao', category: 'Main', is_veg: 1, calories_est: 390 },
      { name: 'Gulab Jamun (1 pc)', category: 'Dessert', is_veg: 1, calories_est: 180 }
    ]
  }
];

export function seedDefaultMessMenusForStudent(db: Database.Database, studentId: string): void {
  const existing = db
    .prepare('SELECT COUNT(*) as cnt FROM mess_menus WHERE student_id = ?')
    .get(studentId) as { cnt: number };

  if (existing.cnt > 0) {
    return;
  }

  const now = new Date().toISOString();
  const insertMenu = db.prepare(`
    INSERT INTO mess_menus (id, student_id, day_of_week, meal_type, title, timing_label, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertMenuItem = db.prepare(`
    INSERT INTO mess_menu_items (id, mess_menu_id, name, category, is_veg, calories_est, tags_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, '[]', ?)
  `);

  const tx = db.transaction(() => {
    for (const entry of DEFAULT_WEEKLY_MENU) {
      const menuId = `menu-${crypto.randomUUID()}`;
      insertMenu.run(
        menuId,
        studentId,
        entry.day_of_week,
        entry.meal_type,
        entry.title,
        entry.timing_label,
        now,
        now
      );
      for (const item of entry.items) {
        insertMenuItem.run(
          `mitem-${crypto.randomUUID()}`,
          menuId,
          item.name,
          item.category,
          item.is_veg,
          item.calories_est,
          now
        );
      }
    }
  });

  tx();
}
