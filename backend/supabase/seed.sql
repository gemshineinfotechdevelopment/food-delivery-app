-- Seed initial Meal Times, Categories, Products, Orders, and Settings for SpiceCraft Kitchen

INSERT INTO meal_times (id, name, start_time, end_time, is_active, manual_override) VALUES
  ('breakfast', 'Breakfast', '07:00', '11:00', TRUE, 'auto'),
  ('lunch', 'Lunch', '12:00', '16:00', TRUE, 'auto'),
  ('evening_snacks', 'Evening Snacks', '16:00', '19:00', TRUE, 'auto'),
  ('dinner', 'Dinner', '19:00', '23:00', TRUE, 'auto')
ON CONFLICT (id) DO NOTHING;

INSERT INTO meal_timings (id, meal_name, start_time, end_time, is_enabled, manual_override) VALUES
  ('breakfast', 'Breakfast', '07:00', '11:00', TRUE, 'auto'),
  ('lunch', 'Lunch', '12:00', '16:00', TRUE, 'auto'),
  ('evening_snacks', 'Evening Snacks', '16:00', '19:00', TRUE, 'auto'),
  ('dinner', 'Dinner', '19:00', '23:00', TRUE, 'auto')
ON CONFLICT (id) DO NOTHING;

INSERT INTO categories (id, name, subtitle, image_url, is_active) VALUES
  ('south_indian', 'South Indian', 'Idly, Dosa & Chettinad classics', 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=400&q=80', TRUE),
  ('north_indian', 'North Indian', 'Paneer, Dal Makhani & Naan', 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80', TRUE),
  ('biryani', 'Biryani', 'Veg, Chicken & Mutton dum biryani', 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80', TRUE),
  ('rice', 'Rice', 'Pulao, Egg & Fried Rice bowls', 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=400&q=80', TRUE),
  ('snacks', 'Snacks', 'Samosas, fries & quick bites', 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80', TRUE),
  ('chicken', 'Chicken', 'Butter Chicken & pepper roasts', 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=400&q=80', TRUE),
  ('mutton', 'Mutton', 'Slow-cooked mutton & rogan josh', 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=400&q=80', TRUE),
  ('fish', 'Fish', 'Coastal fish curry & fry', 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80', TRUE),
  ('desserts', 'Desserts', 'Molten cakes & sweet classics', 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=400&q=80', TRUE),
  ('beverages', 'Beverages', 'Fresh lassi, cold brew & coolers', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&q=80', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO category_meal_times (category_id, meal_time_id) VALUES
  ('south_indian', 'breakfast'), ('south_indian', 'dinner'),
  ('north_indian', 'lunch'), ('north_indian', 'dinner'),
  ('biryani', 'lunch'), ('biryani', 'dinner'),
  ('rice', 'lunch'), ('rice', 'dinner'),
  ('snacks', 'evening_snacks'),
  ('chicken', 'lunch'), ('chicken', 'dinner'),
  ('mutton', 'lunch'), ('mutton', 'dinner'),
  ('fish', 'lunch'), ('fish', 'dinner'),
  ('desserts', 'evening_snacks'), ('desserts', 'dinner'),
  ('beverages', 'breakfast'), ('beverages', 'lunch'), ('beverages', 'evening_snacks'), ('beverages', 'dinner')
ON CONFLICT DO NOTHING;

INSERT INTO products (id, name, description, price, original_price, rating, category_id, food_type, image_url, prep_time, badge, is_available, is_popular, is_best_seller, is_recommended) VALUES
  ('f1', 'Chicken Biryani', 'Long-grain saffron basmati rice slow-cooked on dum with spiced chicken, caramelized onions, and cooling mint raita.', 329, 379, 4.9, 'biryani', 'non-veg', 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', '25 mins', 'Bestseller', TRUE, TRUE, FALSE, FALSE),
  ('f22', 'Veg Biryani', 'Aromatic basmati rice layered with spiced seasonal vegetables, paneer cubes, saffron, and mint raita.', 249, 289, 4.8, 'biryani', 'veg', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80', '22 mins', 'Pure Veg', TRUE, TRUE, FALSE, TRUE),
  ('f18', 'Mutton Biryani', 'Awadhi-style fragrant dum biryani with tender slow-cooked spiced mutton, kewra essence, and crispy birista.', 389, 439, 4.9, 'biryani', 'non-veg', 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80', '28 mins', 'Chef Special', TRUE, FALSE, FALSE, TRUE),
  ('f13', 'Egg Fried Rice', 'Fragrant basmati rice wok-tossed on high flame with farm-fresh eggs, spring onions, garlic, and soy-pepper glaze.', 209, 239, 4.8, 'rice', 'non-veg', 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80', '15 mins', 'Wok Hit', TRUE, TRUE, FALSE, FALSE),
  ('f3', 'Dosa', 'Golden fermented rice-lentil crepe roasted with pure ghee, stuffed with spiced potato masala, coconut chutney, and sambar.', 149, NULL, 4.7, 'south_indian', 'veg', 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80', '15 mins', 'Morning Hit', TRUE, TRUE, FALSE, FALSE),
  ('f15', 'Idly', 'Steamed fluffy rice cakes served warm with hot drumstick sambar and three signature freshly ground chutneys.', 99, NULL, 4.8, 'south_indian', 'veg', 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80', '12 mins', NULL, TRUE, TRUE, FALSE, FALSE),
  ('f4', 'Butter Chicken & Garlic Naan', 'Smoky tandoori chicken simmered in velvety tomato-butter fenugreek gravy, paired with two blistered garlic naans.', 349, 399, 4.9, 'chicken', 'non-veg', 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80', '25 mins', 'Must Try', TRUE, FALSE, FALSE, TRUE),
  ('f2', 'Paneer Tikka Makhani Bowl', 'Char-grilled cottage cheese cubes glazed in creamy tomato makhani gravy, served over fragrant jeera rice with kachumber.', 269, 310, 4.8, 'north_indian', 'veg', 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80', '20 mins', 'Chef Special', TRUE, TRUE, FALSE, TRUE),
  ('f8', 'Punjabi Samosa Platter', 'Crisp flaky pastry pockets stuffed with spiced potatoes and green peas, served with sweet tamarind and mint chutneys.', 119, NULL, 4.8, 'snacks', 'veg', 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80', '12 mins', NULL, TRUE, TRUE, FALSE, FALSE),
  ('f9', 'Signature Mango Lassi', 'Rich Alphonso mango blended with chilled creamy yogurt, roasted pistachios, and aromatic green cardamom.', 129, NULL, 4.9, 'beverages', 'veg', 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&q=80', '8 mins', NULL, TRUE, FALSE, FALSE, TRUE),
  ('f11', 'Belgian Choco Lava Cake', 'Warm dark cocoa sponge revealing a molten Belgian chocolate ganache core, served with vanilla bean drizzle.', 179, 209, 4.9, 'desserts', 'veg', 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=800&q=80', '12 mins', 'Sweet Pick', TRUE, FALSE, FALSE, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO product_meal_times (product_id, meal_time_id) VALUES
  ('f1', 'lunch'), ('f1', 'dinner'),
  ('f22', 'lunch'), ('f22', 'dinner'),
  ('f18', 'lunch'), ('f18', 'dinner'),
  ('f13', 'lunch'), ('f13', 'dinner'),
  ('f3', 'breakfast'), ('f3', 'dinner'),
  ('f15', 'breakfast'),
  ('f4', 'lunch'), ('f4', 'dinner'),
  ('f2', 'lunch'), ('f2', 'dinner'),
  ('f8', 'evening_snacks'),
  ('f9', 'lunch'), ('f9', 'evening_snacks'), ('f9', 'dinner'),
  ('f11', 'evening_snacks'), ('f11', 'dinner')
ON CONFLICT DO NOTHING;

INSERT INTO restaurant_settings (
  id, restaurant_name, tagline, support_phone, support_email, about,
  delivery_time, free_delivery_min_order, delivery_fee, tax_percent,
  accepting_orders, auto_confirm_orders, show_unavailable_items
) VALUES (
  'default',
  'SpiceCraft Kitchen',
  'Artisanal Flavors • Delivered Fresh',
  '+91 80 4123 9876',
  'care@spicecraftkitchen.in',
  'SpiceCraft Kitchen is a single-kitchen culinary studio crafting freshly prepared Indian and contemporary comfort food using hand-ground spices and farm-fresh produce.',
  '25-30 mins',
  299,
  30,
  5,
  TRUE,
  TRUE,
  FALSE
) ON CONFLICT (id) DO NOTHING;

INSERT INTO orders (id, customer_name, customer_phone, items_summary, total_amount, status, payment_method, order_date) VALUES
  ('SC-10428', 'Aarav Sharma', '+91 98765 43210', 'Hyderabadi Dum Biryani × 1, Signature Mango Lassi × 1', 389.30, 'preparing', 'Online Payment (UPI)', 'Today, 1:15 PM'),
  ('SC-10391', 'Priya Nair', '+91 98220 11445', 'Paneer Tikka Makhani Bowl × 2, Belgian Choco Lava Cake × 1', 602.85, 'delivered', 'Cash on Delivery', 'Yesterday, 8:20 PM'),
  ('SC-10312', 'Rohan Verma', '+91 99001 77654', 'Crispy Ghee Masala Dosa × 2, Classic Chicken Fried Rice × 1', 553.35, 'delivered', 'Online Payment (Card)', '09 Dec 2026, 9:10 AM')
ON CONFLICT (id) DO NOTHING;

INSERT INTO admin_users (id, name, email, password_hash, role, is_active) VALUES
  (
    'u_super_admin',
    'SpiceCraft Super Admin',
    'superadmin@spicecraft.in',
    'pbkdf2$100000$sc_super_2026_salt$7947a640df289ddc7782ec0b8b9957b22aadb8b4b10367d02d4a5a8d8c0edbb8',
    'super-admin',
    TRUE
  ),
  (
    'u_admin',
    'SpiceCraft Kitchen Admin',
    'admin@spicecraft.in',
    'pbkdf2$100000$sc_admin_2026_salt$62bb6322ea018b0f0f77e9955ad9817ecb8ef50ea506e65f5b533ed3a7882d57',
    'admin',
    TRUE
  )
ON CONFLICT (id) DO NOTHING;
