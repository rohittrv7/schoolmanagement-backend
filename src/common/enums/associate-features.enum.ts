export enum AssociateFeature {
  // --- CORE MODULES (Sabke liye Common) ---
  DASHBOARD = 'dashboard',
  SETTINGS = 'settings',
  ADD_PEOPLE = 'add_people', // Staff management
  MCHAT_SETUP = 'mchat_setup',
  PAGE_PLUS = 'page_plus', // PDF Page 3 mentions "My page"
  NOTIFICATIONS = 'notifications',

  // --- CONTENT & MEDIA (For Video Creator, Reporter, Influencer) ---
  UPLOAD_VIDEO = 'upload_video',
  UPLOAD_REEL = 'upload_reel',
  CHANNEL_ANALYTICS = 'channel_analytics',
  CONTENT_MONETIZATION = 'content_monetization', // Earnings
  LIVE_STREAMING = 'live_streaming',
  PLAYLIST_MANAGER = 'playlist_manager',

  // --- ADVERTISEMENT (Sabke liye, par alag rights) ---
  POST_AD_VIDEO = 'post_ad_video',
  POST_AD_BANNER = 'post_ad_banner',
  AD_CAMPAIGN_MANAGER = 'ad_campaign_manager',

  // --- PROFESSIONAL SERVICES (For CA, Lawyer, Consultant) ---
  ADD_SERVICE = 'add_service',
  MY_SERVICES_LIST = 'my_services_list',
  CREATE_QUOTATION = 'create_quotation',
  CREATE_INVOICE = 'create_invoice', // For Shops, Factory, Showroom
  APPOINTMENT_MANAGER = 'appointment_manager',
  CLIENT_ENQUIRIES = 'client_enquiries',
  DOCUMENT_VAULT = 'document_vault', // For CA/Lawyer docs

  // --- TRADE & E-COMMERCE (For Shops, Factory, Showroom) ---
  ADD_PRODUCT = 'add_product', // PDF Page 34 "Product Adding Field"
  MY_PRODUCT_INVENTORY = 'my_product_inventory',
  ORDER_MANAGEMENT = 'order_management',
  WAREHOUSE_MANAGEMENT = 'warehouse_management', // For Factory/CNF
  DISCOUNT_COUPONS = 'discount_coupons',
  POS_BILLING = 'pos_billing', // Point of Sale

  // --- LOGISTICS (For Delivery Boy, Courier) ---
  DELIVERY_DASHBOARD = 'delivery_dashboard',
  ACTIVE_DELIVERIES = 'active_deliveries',
  ROUTE_MAP = 'route_map',
  COD_SETTLEMENT = 'cod_settlement',
  BOOK_COURIER = 'book_courier',

  // --- MEDICAL (For Doctor, Hospital, Lab) ---
  PATIENT_APPOINTMENTS = 'patient_appointments',
  DIGITAL_PRESCRIPTION = 'digital_prescription',
  LAB_REPORTS_UPLOAD = 'lab_reports_upload',
  BED_AVAILABILITY = 'bed_availability', // For Hospital

  // --- EDUCATION (For Schools, Coaching) ---
  STUDENT_ADMISSION = 'student_admission',
  CLASS_SCHEDULE = 'class_schedule',
  UPLOAD_STUDY_MATERIAL = 'upload_study_material',
  NOTICE_BOARD = 'notice_board',

  // --- HOSPITALITY (For Hotel, Restaurant) ---
  TABLE_BOOKING = 'table_booking',
  MENU_MANAGER = 'menu_manager',
  ROOM_BOOKING = 'room_booking', // For Hotel
  KITCHEN_ORDER_TICKET = 'kot_system',

  // --- FINANCIAL (For Bank BM) ---
  LOAN_LEADS = 'loan_leads',
  ACCOUNT_OPENING = 'account_opening',

  EARNINGS = 'earnings',
}

export const DEFAULT_FEATURES = ['dashboard', 'settings'];
