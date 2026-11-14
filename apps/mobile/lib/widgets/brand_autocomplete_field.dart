import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../services/api_client.dart';
import 'merchant_avatar.dart';

typedef BrandSearch = Future<List<({String name, String domain})>> Function(String query);

/// A merchant field that suggests brands while typing ("swi" → Swiggy, swiggy.com) from the site's /api/logos/search
/// (ADR 0016), with the brand's logo (or its letter) beside it. Picking a suggestion fills in the brand's name and keeps
/// its domain for the logo; typing anything else keeps exactly what was typed and shows its first letter, in any
/// script. Searches 250 ms after typing stops; an older search's answer is dropped. Ready for an add-transaction sheet.
class BrandAutocompleteField extends StatefulWidget {
  const BrandAutocompleteField({
    super.key,
    required this.controller,
    this.label = 'Merchant',
    this.onPicked,
    this.onUnpicked,
    this.search,
    this.logoFetch,
  });

  final TextEditingController controller;
  final String label;

  /// Called with the brand's name and domain when a suggestion is picked.
  final void Function(String name, String domain)? onPicked;

  /// Called when the text is edited after a pick, so the parent drops the picked brand's domain.
  final VoidCallback? onUnpicked;

  /// How suggestions are found; tests pass their own.
  final BrandSearch? search;

  /// How logos are fetched; tests pass their own.
  final Future<({Uint8List bytes, bool svg})?> Function(String name)? logoFetch;

  @override
  State<BrandAutocompleteField> createState() => _BrandAutocompleteFieldState();
}

class _BrandAutocompleteFieldState extends State<BrandAutocompleteField> {
  final FocusNode _focus = FocusNode();
  String? _domain; // the picked brand's domain, until the text changes
  int _latest = 0; // which search is the newest

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  Future<Iterable<({String name, String domain})>> _suggest(TextEditingValue value) async {
    final mine = ++_latest;
    if (value.text.trim().length < 2) return const [];
    await Future<void>.delayed(const Duration(milliseconds: 250));
    if (mine != _latest || !mounted) return const [];
    final found = await (widget.search ?? ApiClient.instance.searchBrands)(value.text);
    return mine == _latest ? found : const [];
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        MerchantAvatar(name: widget.controller.text, domain: _domain, size: 40, fetch: widget.logoFetch),
        const SizedBox(width: 12),
        Expanded(
          child: RawAutocomplete<({String name, String domain})>(
            textEditingController: widget.controller,
            focusNode: _focus,
            displayStringForOption: (brand) => brand.name,
            optionsBuilder: _suggest,
            onSelected: (brand) {
              setState(() => _domain = brand.domain);
              widget.onPicked?.call(brand.name, brand.domain);
            },
            fieldViewBuilder: (context, controller, focusNode, onSubmitted) => TextField(
              controller: controller,
              focusNode: focusNode,
              decoration: InputDecoration(labelText: widget.label),
              textInputAction: TextInputAction.next,
              onChanged: (_) {
                if (_domain != null) widget.onUnpicked?.call();
                setState(() => _domain = null);
              },
              onSubmitted: (_) => onSubmitted(),
            ),
            optionsViewBuilder: (context, onSelected, options) => Align(
              alignment: Alignment.topLeft,
              child: Material(
                elevation: 6,
                borderRadius: BorderRadius.circular(16),
                clipBehavior: Clip.antiAlias,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 300, maxWidth: 380),
                  child: ListView(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    shrinkWrap: true,
                    children: [
                      for (final brand in options)
                        ListTile(
                          leading: MerchantAvatar(name: brand.name, domain: brand.domain, size: 32, fetch: widget.logoFetch),
                          title: Text(brand.name, maxLines: 1, overflow: TextOverflow.ellipsis),
                          subtitle: Text(brand.domain, maxLines: 1, overflow: TextOverflow.ellipsis),
                          onTap: () => onSelected(brand),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
