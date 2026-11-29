/// A Cashflow category as GET /api/expenses/categories returns it (the fields Quick Expense needs).
class ExpenseCategory {
  final String id;
  final String name;
  final bool isIncome;

  const ExpenseCategory({required this.id, required this.name, this.isIncome = false});

  factory ExpenseCategory.fromJson(Map<String, dynamic> json) => ExpenseCategory(
        id: json['id']?.toString() ?? '',
        name: json['name']?.toString() ?? 'Category',
        isIncome: json['isIncome'] == true,
      );
}
