# NanCy Bakery

เว็บไซต์ร้าน NanCy Bakery และหน้าเจ้าของร้านสำหรับจัดการเมนู สร้างด้วย HTML, CSS และ JavaScript แบบ static และเผยแพร่ผ่าน GitHub Pages ใช้ Supabase Free เป็นบริการฐานข้อมูลและระบบล็อกอิน

## ตั้งค่า Supabase (ทำครั้งเดียว)

1. สมัครหรือเข้าสู่ระบบที่ [supabase.com](https://supabase.com/) แล้วสร้าง Organization และ Project บน Free plan
2. ใน **Project Settings → API** คัดลอก **Project URL** และ **anon / publishable key** (คีย์สาธารณะ) มาใส่ใน `supabase-config.js`:

   ```js
   window.NANCY_SUPABASE_CONFIG = {
     url: "https://YOUR_PROJECT_ID.supabase.co",
     anonKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY"
   };
   ```

3. เปิด **SQL Editor** ใน Supabase แล้ววางและรันเนื้อหาไฟล์ `supabase-setup.sql` ตารางเมนู, สิทธิ์ Row Level Security, bucket สำหรับรูป และเมนูตัวอย่าง 8 รายการจะถูกตั้งค่าให้
4. ใน Supabase ไปที่ **Authentication → Users → Add user → Send invitation** แล้วส่งคำเชิญไปยังอีเมลเจ้าของร้าน เมื่อเปิดลิงก์เชิญ ระบบหลังบ้านจะแจ้งให้ตั้งรหัสผ่าน
5. ใน **SQL Editor** รันคำสั่งนี้ โดยแทน UID ด้วย User UID ของเจ้าของร้าน:

   ```sql
   insert into public.admin_users (user_id)
   values ('ใส่-USER-UUID-ของเจ้าของร้าน');
   ```

6. แก้ไข `supabase-config.js` ใน repository ให้มี Project URL และ anon/publishable key (คีย์สาธารณะ) แล้ว commit การเปลี่ยนแปลง
7. GitHub Pages จะเผยแพร่ไฟล์ใหม่อัตโนมัติ เมื่อเสร็จแล้วเปิด `https://thanatpong90-max.github.io/nancybakery/admin.html` และเข้าสู่ระบบด้วยบัญชีเจ้าของร้าน

`anon` / `publishable` key ออกแบบมาให้ใช้ในหน้าเว็บได้ โดยมี RLS ป้องกันการแก้ไขข้อมูล ส่วน `service_role` / secret key ห้ามใส่ในไฟล์หน้าเว็บหรือส่งให้ผู้อื่นเด็ดขาด

## ฟังก์ชันหลังบ้าน

- เข้าสู่ระบบเฉพาะบัญชีที่ระบุไว้ใน `admin_users`
- เพิ่มและแก้ไขชื่อ หมวดหมู่ ราคา หน่วย ป้าย รายละเอียด รูป และสถานะเปิดขาย
- อัปโหลดรูป JPG, PNG หรือ WebP ขนาดไม่เกิน 5 MB ไปยัง Supabase Storage หรือใช้ URL รูป
- ลบเมนู; เมนูที่ซ่อนจะไม่แสดงในหน้าร้าน

## ข้อควรรู้เกี่ยวกับ Free plan

Supabase Free มีโควตาจำกัด (เช่นฐานข้อมูล 500 MB และพื้นที่ไฟล์ 1 GB) และโปรเจกต์อาจหยุดชั่วคราวเมื่อไม่มีการใช้งานเป็นเวลาหนึ่งสัปดาห์ เงื่อนไขอาจเปลี่ยนแปลงได้ โปรดตรวจสอบ [รายละเอียดราคา](https://supabase.com/pricing)

## เปิดใช้งานในเครื่อง

เปิด `index.html` ด้วยเว็บเบราว์เซอร์; เชื่อม Supabase หลังจากตั้งค่า URL และ anon key แล้ว
