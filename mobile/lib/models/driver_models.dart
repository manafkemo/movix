class DriverProfile {
  final String id;
  final String fullName;
  final String phone;
  final String employmentStatus;

  const DriverProfile({
    required this.id,
    required this.fullName,
    required this.phone,
    required this.employmentStatus,
  });

  factory DriverProfile.fromJson(Map<String, dynamic> json) {
    return DriverProfile(
      id: json['id'] as String,
      fullName: json['fullName'] as String,
      phone: json['phone'] as String,
      employmentStatus: (json['employmentStatus'] as String?) ?? 'ACTIVE',
    );
  }
}

class DriverOrder {
  final String id;
  final String orderCode;
  final String customerName;
  final String customerPhone;
  final String? customerNotes;
  final String storeName;
  final String? storePhone;
  final String pickupAddress;
  final String deliveryAddress;
  final String? deliveryInstructions;
  final String category;
  final double deliveryFee;
  final double driverCommission;
  final String paymentMethod;
  final String paymentStatus;
  final String status;
  final DateTime createdAt;

  const DriverOrder({
    required this.id,
    required this.orderCode,
    required this.customerName,
    required this.customerPhone,
    this.customerNotes,
    required this.storeName,
    this.storePhone,
    required this.pickupAddress,
    required this.deliveryAddress,
    this.deliveryInstructions,
    required this.category,
    required this.deliveryFee,
    required this.driverCommission,
    required this.paymentMethod,
    required this.paymentStatus,
    required this.status,
    required this.createdAt,
  });

  factory DriverOrder.fromJson(Map<String, dynamic> json) {
    return DriverOrder(
      id: json['id'] as String,
      orderCode: json['orderCode'] as String,
      customerName: json['customerName'] as String,
      customerPhone: json['customerPhone'] as String,
      customerNotes: json['customerNotes'] as String?,
      storeName: json['storeName'] as String,
      storePhone: json['storePhone'] as String?,
      pickupAddress: json['pickupAddress'] as String,
      deliveryAddress: json['deliveryAddress'] as String,
      deliveryInstructions: json['deliveryInstructions'] as String?,
      category: json['category'] as String,
      deliveryFee: (json['deliveryFee'] as num).toDouble(),
      driverCommission: (json['driverCommission'] as num).toDouble(),
      paymentMethod: json['paymentMethod'] as String,
      paymentStatus: json['paymentStatus'] as String,
      status: json['status'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}

class DriverDashboard {
  final String currency;
  final int assignedNew;
  final int active;
  final int delivered;
  final int cancelled;
  final int failed;
  final int returned;
  final double totalEarnings;
  final double outstandingBalance;
  final double totalFeesCollected;

  const DriverDashboard({
    required this.currency,
    required this.assignedNew,
    required this.active,
    required this.delivered,
    required this.cancelled,
    required this.failed,
    required this.returned,
    required this.totalEarnings,
    required this.outstandingBalance,
    required this.totalFeesCollected,
  });

  factory DriverDashboard.fromJson(Map<String, dynamic> json) {
    final orders = json['orders'] as Map<String, dynamic>;
    final finance = json['finance'] as Map<String, dynamic>;
    return DriverDashboard(
      currency: (json['currency'] as String?) ?? 'YER',
      assignedNew: (orders['assignedNew'] as num?)?.toInt() ?? 0,
      active: (orders['active'] as num?)?.toInt() ?? 0,
      delivered: (orders['delivered'] as num?)?.toInt() ?? 0,
      cancelled: (orders['cancelled'] as num?)?.toInt() ?? 0,
      failed: (orders['failed'] as num?)?.toInt() ?? 0,
      returned: (orders['returned'] as num?)?.toInt() ?? 0,
      totalEarnings: (finance['totalEarnings'] as num?)?.toDouble() ?? 0,
      outstandingBalance: (finance['outstandingBalance'] as num?)?.toDouble() ?? 0,
      totalFeesCollected: (finance['totalFeesCollected'] as num?)?.toDouble() ?? 0,
    );
  }
}

class DriverSettlementRecord {
  final String id;
  final double amountSubmitted;
  final double remainingBalance;
  final String? notes;
  final DateTime settlementDate;

  const DriverSettlementRecord({
    required this.id,
    required this.amountSubmitted,
    required this.remainingBalance,
    this.notes,
    required this.settlementDate,
  });

  factory DriverSettlementRecord.fromJson(Map<String, dynamic> json) {
    return DriverSettlementRecord(
      id: json['id'] as String,
      amountSubmitted: (json['amountSubmitted'] as num).toDouble(),
      remainingBalance: (json['remainingBalance'] as num).toDouble(),
      notes: json['notes'] as String?,
      settlementDate: DateTime.parse(json['settlementDate'] as String),
    );
  }
}

class DriverFinanceSummary {
  final String currency;
  final int totalDeliveries;
  final double totalFeesCollected;
  final double totalDriverCommission;
  final double totalSubmitted;
  final double outstandingBalance;
  final List<DriverSettlementRecord> settlements;

  const DriverFinanceSummary({
    required this.currency,
    required this.totalDeliveries,
    required this.totalFeesCollected,
    required this.totalDriverCommission,
    required this.totalSubmitted,
    required this.outstandingBalance,
    required this.settlements,
  });

  factory DriverFinanceSummary.fromJson(Map<String, dynamic> json) {
    final list = (json['settlements'] as List<dynamic>? ?? [])
        .map((e) => DriverSettlementRecord.fromJson(e as Map<String, dynamic>))
        .toList();
    return DriverFinanceSummary(
      currency: (json['currency'] as String?) ?? 'YER',
      totalDeliveries: (json['totalDeliveries'] as num?)?.toInt() ?? 0,
      totalFeesCollected: (json['totalFeesCollected'] as num?)?.toDouble() ?? 0,
      totalDriverCommission: (json['totalDriverCommission'] as num?)?.toDouble() ?? 0,
      totalSubmitted: (json['totalSubmitted'] as num?)?.toDouble() ?? 0,
      outstandingBalance: (json['outstandingBalance'] as num?)?.toDouble() ?? 0,
      settlements: list,
    );
  }
}
