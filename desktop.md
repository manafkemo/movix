PRODUCT REQUIREMENTS DOCUMENT (PRD)

MOVIX — Delivery Management & Administration System

Product Name: Movix Management
Platform: Web Application / Desktop Browser
Product Type: Delivery Operations Management System
Version: 1.0

1. Product Overview

Movix Management is a centralized administrative platform designed to manage all delivery operations within the Movix company.

The system allows administrators and authorized employees to register customer orders received through WhatsApp, assign orders to drivers, monitor delivery operations, manage financial transactions, and generate business reports.

The system connects with the Movix Driver mobile application through a centralized backend.

2. Product Objectives

- Centralize all delivery operations.
- Manage orders received through WhatsApp.
- Assign orders to delivery drivers.
- Monitor drivers and delivery progress.
- Manage company revenue and driver payments.
- Improve operational efficiency.
- Generate accurate business reports.

3. User Roles and Permissions

A. Super Administrator

- Full system access.
- Manage employees and drivers.
- Configure system settings.
- Manage financial settings.
- View all reports.
- Manage permissions.

B. Operations Manager

- Manage orders.
- Assign drivers.
- Monitor deliveries.
- View operational reports.
- Manage delivery issues.

C. Order Entry Employee

- Register new orders.
- Edit permitted order information.
- View order status.
- Search existing orders.

D. Accountant

- Manage financial transactions.
- Review driver balances.
- Record cash settlements.
- Generate financial reports.

4. Main Dashboard

The dashboard must display:

- Total orders.
- New orders.
- Pending orders.
- Orders in progress.
- Completed deliveries.
- Cancelled orders.
- Failed deliveries.
- Active drivers.
- Total daily revenue.
- Total company commission.
- Outstanding driver balances.

5. Order Management

Administrators and authorized employees can create orders manually.

Each order must include:

Customer Information

- Customer name.
- Phone number.
- Additional contact information.

Store Information

- Store name.
- Store contact number.
- Pickup address.

Delivery Information

- Customer delivery address.
- Map coordinates.
- Order category.
- Delivery instructions.

Financial Information

- Delivery fee.
- Driver commission.
- Company commission.
- Payment status.
- Payment method.

System Information

- Unique Order ID.
- Order creation date.
- Assigned driver.
- Current order status.
- Employee who created the order.

6. WhatsApp Order Registration

The system must support the existing Movix business workflow.

Initial Version:

- Employees receive customer requests through WhatsApp.
- Employees manually register the order in Movix Management.
- The system generates a unique Order ID.
- The administrator assigns a driver.

Future Integration:

- Not planned. All orders received via WhatsApp are entered manually by employees inside Movix Management, with no WhatsApp API integration or automated message extraction.

7. Driver Management

Administrators can:

- Create driver accounts.
- Edit driver information.
- Activate or deactivate accounts.
- Assign orders.
- View driver performance.
- Monitor driver availability.
- View completed deliveries.
- Review driver financial balances.
- View driver delivery history.

Driver information includes:

- Full name.
- Phone number.
- Account credentials.
- Employment status.
- Total deliveries.
- Current assigned orders.
- Financial balance.

8. Order Assignment

The system must allow administrators to:

- Assign orders to individual drivers.
- Reassign orders.
- Cancel assignments.
- View available drivers.
- View drivers' active workloads.
- Send instant assignment notifications.

Once an order is assigned, it must immediately appear in the driver's mobile application.

9. Real-Time Order Tracking

Administrators can monitor:

- Current order status.
- Assigned driver.
- Pickup progress.
- Delivery progress.
- Delivery completion.
- Delivery failure.

The system should provide a live map showing drivers who have enabled location sharing during working hours.

10. Financial Management

The financial module must manage:

Company Revenue

- Total delivery revenue.
- Company commission.
- Daily revenue.
- Monthly revenue.

Driver Accounts

- Driver earnings.
- Amount collected.
- Amount submitted to the company.
- Outstanding balances.
- Settlement history.

Example:

Delivery fee: 1,000 YER
Driver commission: 700 YER
Movix commission: 300 YER

All commission rates must be configurable.

11. Employee Management

- Create employee accounts.
- Assign roles.
- Configure permissions.
- Activate or deactivate accounts.
- Monitor employee activities.
- Maintain an audit log of important changes.

12. Reports and Analytics

The system must generate:

Operational Reports

- Daily orders.
- Weekly orders.
- Monthly orders.
- Completed deliveries.
- Cancelled deliveries.
- Failed deliveries.

Financial Reports

- Daily revenue.
- Monthly revenue.
- Company profit from delivery commissions.
- Driver earnings.
- Outstanding balances.
- Payment settlements.

Driver Performance Reports

- Total deliveries per driver.
- Successful delivery rate.
- Failed delivery rate.
- Average delivery completion time.

Reports should support PDF and Excel exports.

13. Search and Filtering

Users should be able to search and filter orders using:

- Order ID.
- Customer name.
- Customer phone number.
- Store name.
- Driver name.
- Order status.
- Date range.

14. System Notifications

- New order notifications.
- Driver assignment notifications.
- Delivery completion notifications.
- Failed delivery notifications.
- Payment settlement notifications.
- System alerts.

15. User Interface Requirements

- Professional administrative dashboard.
- Movix branding.
- Clean and modern design.
- Sidebar navigation.
- Data tables with sorting and filtering.
- Interactive maps.
- Arabic and English support.
- Right-to-left support.
- Responsive design for desktop and tablet.

16. Security Requirements

- Secure login.
- Role-based access control.
- Encrypted data transmission.
- Secure database access.
- Activity logs.
- Protection against unauthorized access.
- Regular database backups.

17. Technical Architecture

The desktop system and mobile application must use one centralized backend.

Core components:

- Frontend: Web-based administration dashboard.
- Backend: REST API.
- Database: Centralized relational database.
- Real-time communication: WebSockets or equivalent.
- Authentication: Secure token-based authentication.
- Notifications: Push notification service.
- Maps: Google Maps or an alternative mapping provider.

18. Non-Functional Requirements

- Fast response times.
- High availability.
- Reliable data synchronization.
- Scalable architecture.
- Database backup and recovery.
- Support for multiple employees and drivers.
- Compatibility with modern browsers.

19. Success Criteria

- All orders are managed through one centralized platform.
- Assigned orders appear instantly in the driver application.
- Delivery statuses synchronize automatically.
- Administrators can monitor delivery operations.
- Financial reports are accurate.
- Employees have appropriate access permissions.
- The system supports future expansion of Movix operations.