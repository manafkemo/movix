PRODUCT REQUIREMENTS DOCUMENT (PRD)

MOVIX — Driver Mobile Application

Product Name: Movix Driver
Platform: Android & iOS
Product Type: Delivery Management Mobile Application
Version: 1.0

1. Product Overview

Movix Driver is a mobile application designed for delivery drivers working with Movix. It allows drivers to receive assigned delivery orders, view pickup and delivery information, update order statuses, communicate with customers, and track their delivery activities.

The application connects directly to the Movix central management system.

2. Product Objectives

- Simplify delivery operations for drivers.
- Provide instant notifications for new assigned orders.
- Reduce communication errors between drivers and administrators.
- Track delivery progress in real time.
- Maintain accurate records of completed and cancelled deliveries.

3. User Roles

Delivery Driver

- Access assigned orders.
- View order details.
- Update delivery status.
- Contact customers.
- View personal delivery history.
- View financial records.

4. Authentication

- Secure login using phone number or username and password.
- Password recovery.
- Secure logout.
- Individual driver accounts.
- Account activation and deactivation controlled by administrators.

5. Dashboard

The home screen must display:

- New assigned orders.
- Pending deliveries.
- Orders currently being delivered.
- Completed deliveries.
- Cancelled orders.
- Daily delivery statistics.
- Total earnings.

6. Order Management

Each order must contain:

- Unique Order ID.
- Customer name.
- Customer phone number.
- Store name.
- Pickup location.
- Delivery location.
- Order category (clothes, shoes, perfumes, packages, etc.).
- Delivery fee.
- Additional notes.
- Order creation date.
- Assigned driver.
- Current order status.

7. Order Status Workflow

Drivers can update order statuses:

1. Assigned — The order has been assigned to the driver.
2. Accepted — The driver accepts the order.
3. On the Way to Pickup — The driver is heading to the store.
4. Picked Up — The driver has collected the package.
5. On the Way to Customer — The driver is delivering the package.
6. Delivered — The customer has received the package.
7. Failed Delivery — The delivery could not be completed.
8. Returned — The package has been returned to the store.

8. Maps and Navigation

- Display pickup and delivery locations on a map.
- Open navigation using Google Maps.
- Show the driver's current location when location sharing is enabled.
- Allow administrators to monitor driver locations.
- Location tracking should follow company privacy policies and only operate during authorized working periods.

9. Notifications

Drivers receive notifications for:

- New assigned orders.
- Order changes.
- Cancelled orders.
- Administrative announcements.
- Payment and financial updates.

10. Customer Communication

- Call the customer directly.
- Open WhatsApp conversation with the customer.
- View customer contact information.
- Record delivery notes.

11. Financial Management

Drivers can view:

- Total completed deliveries.
- Total delivery fees collected.
- Driver commission or earnings.
- Amounts owed to the company.
- Amounts already submitted to the company.
- Financial transaction history.

Financial values and commission rules must be configurable by administrators.

12. Delivery History

- View previous orders.
- Search by Order ID.
- Filter by date.
- Filter by delivery status.
- View completed and failed deliveries.

13. User Interface Requirements

- Modern, professional interface.
- Movix brand identity.
- Simple navigation.
- Arabic and English language support.
- Right-to-left layout for Arabic.
- Light and dark modes.
- Responsive layouts for different phone sizes.

14. Security Requirements

- Secure authentication.
- Role-based access control.
- Encrypted communication.
- Drivers can only access their assigned orders.
- Drivers cannot modify delivery fees or financial records without authorization.
- Secure storage of sensitive information.

15. Technical Requirements

- Centralized backend API.
- Real-time order synchronization.
- Push notifications.
- GPS and map integration.
- Secure database.
- Reliable synchronization during temporary network interruptions.

16. Success Criteria

- Drivers receive assigned orders without manual communication.
- Order statuses synchronize with the desktop dashboard.
- Administrators can monitor delivery progress.
- Driver financial records remain accurate.
- The application is easy to use with minimal training.