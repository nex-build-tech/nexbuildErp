-- Update user roles to match Client Excel designations
-- Run against the database after the API has seeded TRUSHIFT_DIRECTORY_ROLES

WITH role_map (username, role_code) AS (
  VALUES
    -- Head Office
    ('ImranShaikh', 'manager'),
    ('bipin.singh', 'sr_accountant'),
    ('kashish.b', 'receptionist'),
    ('amit.gurav', 'accounts_head'),
    ('vinayak.rahate', 'jr_account_executive'),
    ('kalpesh.rahate', 'accounts_head'),
    ('priya.shetye', 'office_assistant'),
    ('vilas.kale', 'crm_head'),
    ('MayuriKadam', 'crm_executive'),
    ('namrata.patil', 'sr_account_executive'),
    ('pravin.panchal', 'office_assistant'),
    ('mrunali.more', 'sr_account_executive'),
    ('vaidyanath.sir', 'legal_consultant'),
    ('sachin.swamy', 'projects_head'),
    ('viraj.agare', 'office_assistant'),
    ('purvesh.patil', 'it_executive'),
    ('sahil.driver', 'driver'),
    ('santosh.driver', 'driver'),

    -- Sales Office
    ('AnandDas', 'avp_sales_marketing'),
    ('swapnil.pawar', 'sales_manager'),
    ('tanisha.chalke', 'sales_exec'),
    ('sanket.tambe', 'jr_digital_marketing_exec'),

    -- Kings My Home
    ('atul.nikam', 'supervisor'),
    ('satish.rana', 'supervisor'),
    ('suraj.prajapti', 'electrician'),
    ('bharat.singh', 'plumber'),
    ('dhiraj.bhingarde', 'supervisor'),
    ('saurabh.gupta', 'electrician'),
    ('rohit.sharma', 'supervisor'),

    -- Om Sai
    ('alkesh.gharat', 'office_assistant'),
    ('amit.wairkar', 'procurement'),
    ('hemant.shinde', 'crm_account_executive'),
    ('pramod.store', 'store_keeper'),
    ('vinod.jadhav', 'safety'),
    ('ashok.nirmal', 'office_assistant'),
    ('badal.saket', 'driver'),
    ('deepti', 'crm_executive'),
    ('diksha', 'crm_executive'),
    ('manisha.jadhav', 'billing_engineer'),
    ('vaishali.yadav', 'office_assistant'),
    ('ravi.kishan', 'supervisor'),
    ('shashikant', 'supervisor'),
    ('shekhar.lad', 'site_head'),
    ('vastav', 'driver'),
    ('vipul', 'supervisor'),
    ('vishal.tajane', 'site_engineer'),
    ('vijay.ghorpade', 'office_assistant'),
    ('naresh', 'supervisor'),
    ('ashok.solkar', 'back_office'),
    ('ashok.gaikwad', 'crane_operator'),
    ('siddhesh.dalvi', 'senior_engineer'),
    ('someshwar', 'signal_man'),
    ('balu.rathod', 'driver'),
    ('swamini.avhad', 'crm_executive')
)
UPDATE users u
SET
  role_id = r.id,
  updated_at = NOW()
FROM role_map rm
JOIN roles r ON LOWER(r.code) = LOWER(rm.role_code)
WHERE u.username = rm.username
  AND (r.tenant_id = u.tenant_id OR r.tenant_id IS NULL);
