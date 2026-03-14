# Receipt Generation Service

## Overview

The `ReceiptGenerationService` is responsible for generating fee receipts when payment submissions are approved. This service implements the requirements specified in Requirement 10 (Fee Receipt Generation) of the School Management System Enhancements specification.

## Features Implemented

### 1. Unique Receipt Number Generation
- **Format**: `RCP-YYYYMMDD-HHMMSS-XXXXX`
  - `RCP`: Receipt prefix
  - `YYYYMMDD`: Date (e.g., 20240115)
  - `HHMMSS`: Time (e.g., 143025)
  - `XXXXX`: Random 5-character alphanumeric string
- **Uniqueness**: Combination of timestamp and random string ensures uniqueness
- **Requirements**: 10.1

### 2. Receipt Data Preparation
The service prepares comprehensive receipt data including:
- Receipt number
- Student details (name, class, roll number, ID)
- Fee breakdown (itemized list of fee types and amounts)
- Total amount paid
- Late fees (if applicable)
- Payment date
- Approver information
- School details (name, address, phone, email, logo)

**Requirements**: 10.2, 10.7, 10.8

### 3. PDF Generation (Placeholder)
- Current implementation returns a mock PDF URL
- Designed to be extended with actual PDF generation using libraries like:
  - `pdfkit`: Programmatic PDF generation
  - `puppeteer`: HTML to PDF conversion
  - `pdf-lib`: PDF manipulation
- **Requirements**: 10.4, 10.9

### 4. HTML Receipt Generation
- Generates formatted HTML receipt for preview or email
- Includes all receipt details in a professional layout
- Responsive design with proper styling
- Can be used for:
  - Email notifications
  - Web preview before PDF generation
  - Printing directly from browser

### 5. Integration with Payment Approval
- Automatically triggered when payment is approved
- Receipt URL stored in `PaymentSubmission` entity
- Receipt record created in `FeeReceipt` entity
- Transaction-safe implementation
- **Requirements**: 10.1, 10.5, 10.6, 10.10

## API Integration

### Updated `approvePayment` Method
The `FeesService.approvePayment` method now:
1. Generates unique receipt number
2. Prepares receipt data with all required information
3. Generates receipt PDF (currently mock)
4. Stores receipt URL in payment submission
5. Creates receipt record in database

All operations are performed within a database transaction to ensure data consistency.

## Data Flow

```
Payment Approval Request
    ↓
Generate Receipt Number
    ↓
Prepare Receipt Data
    ↓
Generate PDF (mock)
    ↓
Update Payment Submission
    ↓
Create Receipt Record
    ↓
Return Success Response
```

## Requirements Coverage

| Requirement | Status | Implementation |
|-------------|--------|----------------|
| 10.1 | ✅ | Unique receipt number generated on approval |
| 10.2 | ✅ | All required details included in receipt data |
| 10.3 | ✅ | Download endpoint available (existing) |
| 10.4 | 🔄 | PDF format (mock implementation) |
| 10.5 | ✅ | Receipt URL stored in PaymentSubmission |
| 10.6 | ✅ | Regeneration supported (can call service again) |
| 10.7 | 🔄 | School logo support (placeholder) |
| 10.8 | ✅ | Total amount with late fees calculated |
| 10.9 | 🔄 | Performance (mock generation is instant) |
| 10.10 | ✅ | Multiple downloads supported (URL stored) |

✅ = Fully Implemented
🔄 = Partially Implemented (requires additional setup)

## Future Enhancements

### 1. Actual PDF Generation
To implement real PDF generation, install a PDF library:

```bash
npm install pdfkit @types/pdfkit
# or
npm install puppeteer
```

Then update the `generateReceipt` method to:
- Create PDF document with proper formatting
- Include school logo and branding
- Generate professional layout
- Upload to cloud storage (S3/Cloudinary)
- Return actual cloud storage URL

### 2. School Logo Integration
- Fetch school logo from school entity
- Include in receipt header
- Support multiple image formats

### 3. Digital Signature
- Add digital signature for authenticity
- Include QR code for verification
- Implement receipt verification endpoint

### 4. Email Integration
- Automatically email receipt to parent
- Use HTML receipt for email body
- Attach PDF receipt

### 5. Receipt Templates
- Support multiple receipt templates
- Allow schools to customize receipt layout
- Template selection based on school preferences

## Testing

Comprehensive unit tests are provided in `receipt-generation.service.spec.ts`:
- Receipt number generation and uniqueness
- Receipt data preparation with all fields
- Handling of missing optional data
- Late fee calculation
- HTML generation with proper formatting

All tests pass successfully.

## Usage Example

```typescript
// In FeesService
const receiptNumber = this.receiptGenerationService.generateReceiptNumber();

const receiptData = await this.receiptGenerationService.prepareReceiptData(
  payment,
  feeRecord,
  feeStructure,
  studentData,
  schoolData,
  approverName,
);

const receiptUrl = await this.receiptGenerationService.generateReceipt(receiptData);

// For HTML preview
const html = this.receiptGenerationService.generateReceiptHTML(receiptData);
```

## Notes

- The service is designed to be stateless and reusable
- All methods are async to support future cloud storage integration
- Error handling is implemented with proper exception types
- The service follows NestJS best practices and patterns
- Receipt generation is integrated into the payment approval transaction for data consistency
