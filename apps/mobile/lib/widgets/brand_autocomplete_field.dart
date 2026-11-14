import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../data/brand_search.dart';
import '../services/api_client.dart';
import 'merchant_avatar.dart';

typedef Brand = ({String name, String domain});
typedef BrandSearch = Future<List<Brand>> Function(String query);

/// A merchant field that suggests brands while typing ("sw" → Swiggy, swiggy.com), with the brand's logo (or its
/// letter) beside it (ADR 0016). The app's own brand list answers on every keystroke; 200 ms after typing stops, the
/// site's /api/logos/search adds outside suggestions below them (one per domain), or answers alone when the list has
/// nothing. An older search's answer is dropped. Picking a suggestion fills in the brand's name and keeps its domain for
/// the logo; typing anything else keeps exactly what was typed and shows its first letter, in any script. Ready for an
/// add-transaction sheet.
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
  final ValueNotifier<List<Brand>> _extra = ValueNotifier(const []); // outside suggestions shown below the list's
  // While the site alone is being asked, RawAutocomplete still holds the older text's options; they're hidden, not
  // offered, until its answer replaces them.
  final ValueNotifier<bool> _waiting = ValueNotifier(false);
  String? _domain; // the picked brand's domain, until the text changes
  int _latest = 0; // which search is the newest

  @override
  void dispose() {
    _focus.dispose();
    _extra.dispose();
    _waiting.dispose();
    super.dispose();
  }

  // The list's matches at once; the site's answer later, appended (RawAutocomplete only refreshes its options when the
  // text changes, so later results go through _extra and can be tapped but not reached with arrow keys) or, when the
  // list has none, as the options themselves. Six in all, as the site answers six with the list's first.
  FutureOr<Iterable<Brand>> _suggest(TextEditingValue value) {
    final mine = ++_latest;
    _extra.value = const [];
    _waiting.value = false;
    if (value.text.trim().runes.length < 2) return const [];
    final local = searchLocalBrands(value.text);
    if (local.length >= 6) return local; // the site would add nothing
    final remote = _remote(value.text, mine);
    if (local.isEmpty) {
      _waiting.value = true;
      return remote.whenComplete(() {
        if (mine == _latest && mounted) _waiting.value = false;
      });
    }
    remote.then((found) {
      if (mine != _latest || !mounted) return;
      final shown = {for (final b in local) b.domain};
      _extra.value = [for (final b in found) if (!shown.contains(b.domain)) b].take(6 - local.length).toList();
    });
    return local;
  }

  Future<List<Brand>> _remote(String text, int mine) async {
    await Future<void>.delayed(const Duration(milliseconds: 200));
    if (mine != _latest || !mounted) return const [];
    try {
      final found = await (widget.search ?? ApiClient.instance.searchBrands)(text);
      return mine == _latest ? found : const [];
    } catch (_) {
      return const []; // offline or failing: the list's matches stay
    }
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        MerchantAvatar(name: widget.controller.text, domain: _domain, size: 40, fetch: widget.logoFetch),
        const SizedBox(width: 12),
        Expanded(
          child: RawAutocomplete<Brand>(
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
              // Enter picks the highlighted row, but never a hidden one left from older text.
              onSubmitted: (_) {
                if (!_waiting.value) onSubmitted();
              },
            ),
            optionsViewBuilder: (context, onSelected, options) => Align(
              alignment: Alignment.topLeft,
              child: Material(
                elevation: 6,
                borderRadius: BorderRadius.circular(16),
                clipBehavior: Clip.antiAlias,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 300, maxWidth: 380),
                  child: ListenableBuilder(
                    listenable: Listenable.merge([_extra, _waiting]),
                    builder: (context, _) => _waiting.value ? const SizedBox.shrink() : ListView(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      shrinkWrap: true,
                      children: [
                        for (final brand in [...options, ..._extra.value])
                          ListTile(
                            key: ValueKey(brand.domain),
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
        ),
      ],
    );
  }
}
