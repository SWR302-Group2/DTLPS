import 'package:material_ui/material_ui.dart';

import 'account_session.dart';
import 'admin_page.dart';
import 'auth_page.dart';
import 'catalog.dart';
import 'guide.dart';
import 'intro_page.dart';
import 'practice/practice_page.dart';
import 'practice/progress.dart';
import 'progress_page.dart';
import 'tuner/tuner_page.dart';
import 'widgets.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final account = AccountSession.fromEnvironment();
  await account.restore();
  runApp(DtlpsApp(account: account));
}

class DtlpsApp extends StatelessWidget {
  const DtlpsApp({super.key, required this.account});

  final AccountSession account;

  @override
  Widget build(BuildContext context) {
    final colors = ColorScheme.fromSeed(seedColor: const Color(0xff244d3d))
        .copyWith(
          primary: const Color(0xff244d3d),
          primaryContainer: const Color(0xffe9efe2),
          onPrimaryContainer: const Color(0xff17392c),
          surface: const Color(0xfffffefa),
          onSurface: const Color(0xff202c26),
          onSurfaceVariant: const Color(0xff535e54),
          outlineVariant: const Color(0xffd9dbd0),
        );
    final theme = ThemeData(
      colorScheme: colors,
      scaffoldBackgroundColor: const Color(0xfff7f6f0),
    );
    const display = 'Playfair Display';
    return MaterialApp(
      title: 'DTLPS',
      debugShowCheckedModeBanner: false,
      locale: const Locale('vi'),
      supportedLocales: const [Locale('vi')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: theme.copyWith(
        textTheme: theme.textTheme.copyWith(
          headlineMedium: theme.textTheme.headlineMedium!.copyWith(
            fontFamily: display,
            fontWeight: FontWeight.w600,
          ),
          headlineSmall: theme.textTheme.headlineSmall!.copyWith(
            fontFamily: display,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      home: _Home(account: account),
    );
  }
}

class _Home extends StatefulWidget {
  const _Home({required this.account});

  final AccountSession account;

  @override
  State<_Home> createState() => _HomeState();
}

class _HomeState extends State<_Home> {
  late Future<Catalog> _catalog = Catalog.load();
  final _store = ProgressStore();
  final _search = TextEditingController();
  final _startGuide = GlobalKey();
  int _tab = 0;
  int _length = 0;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Row(
        children: [
          Image.asset(
            'assets/bridges.png',
            width: 30,
            excludeFromSemantics: true,
          ),
          const SizedBox(width: 10),
          const Flexible(child: Text('DTLPS', overflow: TextOverflow.ellipsis)),
        ],
      ),
      actions: [
        ListenableBuilder(
          listenable: widget.account,
          builder: (context, _) => TextButton(
            onPressed: widget.account.user == null ? _signIn : _signOut,
            child: Text(
              widget.account.user == null ? 'Đăng nhập' : 'Đăng xuất',
            ),
          ),
        ),
      ],
    ),
    bottomNavigationBar: NavigationBar(
      selectedIndex: _tab,
      onDestinationSelected: (index) => setState(() => _tab = index),
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.library_music_outlined),
          label: 'Thư viện',
        ),
        NavigationDestination(
          icon: Icon(Icons.insights_outlined),
          label: 'Tiến độ',
        ),
        NavigationDestination(icon: Icon(Icons.tune), label: 'Lên dây'),
        NavigationDestination(
          icon: Icon(Icons.auto_stories_outlined),
          label: 'Giới thiệu',
        ),
      ],
    ),
    body: SafeArea(
      top: false,
      bottom: false,
      child: Center(
        child: SizedBox(
          width: 700,
          child: switch (_tab) {
            1 => ProgressPage(store: _store, onChoose: _showLibrary),
            2 => const DetectorPage(),
            3 => IntroPage(
              onChoose: _showLibrary,
              onAdmin: () => Navigator.of(context).push<void>(
                MaterialPageRoute<void>(builder: (_) => const AdminPage()),
              ),
            ),
            _ => FutureBuilder<Catalog>(
              future: _catalog,
              builder: (context, snapshot) {
                if (snapshot.hasError) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text('Chưa mở được thư viện bài tập.'),
                        TextButton(
                          onPressed: () =>
                              setState(() => _catalog = Catalog.load()),
                          child: const Text('Thử lại'),
                        ),
                      ],
                    ),
                  );
                }
                if (!snapshot.hasData) {
                  return const Center(
                    child: CircularProgressIndicator(
                      semanticsLabel: 'Đang mở thư viện',
                    ),
                  );
                }
                return _library(snapshot.data!);
              },
            ),
          },
        ),
      ),
    ),
  );

  void _showLibrary() => setState(() => _tab = 0);

  Future<void> _signIn() => Navigator.of(context).push<void>(
    MaterialPageRoute<void>(builder: (_) => AuthPage(account: widget.account)),
  );

  Future<void> _signOut() async {
    try {
      await widget.account.signOut();
    } catch (_) {
      if (mounted && widget.account.user != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Chưa đăng xuất được. Hãy thử lại.')),
        );
      }
    }
  }

  Future<void> _openLesson(Catalog catalog, Song song) async {
    FocusScope.of(context).unfocus();
    if (widget.account.user == null) await _signIn();
    if (!mounted || widget.account.user == null) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => PracticePage(
          song: song,
          instruments: catalog.instruments,
          store: _store,
        ),
      ),
    );
  }

  Widget _library(Catalog catalog) {
    final theme = Theme.of(context);
    final term = _searchKey(_search.text.trim());
    final songs = catalog.songs.where(
      (song) =>
          _searchKey(song.title).contains(term) &&
          (term.isNotEmpty ||
              _length == 0 ||
              (song.bars > 8) == (_length == 2)),
    );
    return ListView(
      key: const PageStorageKey('library'),
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
      children: [
        DecoratedBox(
          decoration: BoxDecoration(
            color: const Color(0xff17392c),
            borderRadius: BorderRadius.circular(18),
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(
                  header: true,
                  child: Text(
                    'Tự tập đàn tranh',
                    style: theme.textTheme.headlineMedium!.copyWith(
                      color: const Color(0xfffff7e5),
                    ),
                  ),
                ),
                const SizedBox(height: 7),
                const Text(
                  'Chọn bài, nghe mẫu rồi gảy theo từng đoạn. Tập với micro để biết nốt nào cần tập lại.',
                  style: TextStyle(color: Color(0xffe4ebd9)),
                ),
                const SizedBox(height: 8),
                Center(
                  child: Image.asset(
                    'assets/instrument.webp',
                    height: 100,
                    excludeFromSemantics: true,
                  ),
                ),
                FilledButton.icon(
                  key: _startGuide,
                  onPressed: () => _openLesson(catalog, catalog.songs.first),
                  icon: const Icon(Icons.play_arrow),
                  label: const Text('Bắt đầu luyện'),
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xfffff7e5),
                    foregroundColor: theme.colorScheme.primary,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 24),
        Row(
          children: [
            Expanded(
              child: Semantics(
                header: true,
                child: Text(
                  'Bài tập gảy đơn',
                  style: theme.textTheme.headlineSmall,
                ),
              ),
            ),
            GuideLauncher(
              name: 'library',
              finishLabel: 'Mở bài này',
              onFinish: () => _openLesson(catalog, catalog.songs.first),
              steps: [
                (
                  target: _startGuide,
                  title: 'Mở bài tập đầu tiên',
                  detail: 'Bấm Bắt đầu luyện để mở bài đầu, hoặc chọn một bài trong thư viện bên dưới.',
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _search,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            labelText: 'Tìm bài tập',
            prefixIcon: const Icon(Icons.search),
            border: const OutlineInputBorder(),
            suffixIcon: _search.text.isEmpty
                ? null
                : IconButton(
                    tooltip: 'Xóa tìm kiếm',
                    icon: const Icon(Icons.close),
                    onPressed: () => setState(_search.clear),
                  ),
          ),
        ),
        const SizedBox(height: 12),
        if (term.isEmpty) ...[
          SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Tất cả')),
              ButtonSegment(value: 1, label: Text('Bài ngắn')),
              ButtonSegment(value: 2, label: Text('Bài dài')),
            ],
            selected: {_length},
            showSelectedIcon: false,
            onSelectionChanged: (value) =>
                setState(() => _length = value.single),
          ),
          const SizedBox(height: 12),
        ],
        if (songs.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: Text('Chưa tìm thấy bài tập phù hợp.'),
          ),
        for (final song in songs)
          Panel(
            padding: 0,
            child: ListTile(
              onTap: () => _openLesson(catalog, song),
              contentPadding: const EdgeInsets.fromLTRB(10, 8, 12, 8),
              // Khung đúng tỉ lệ ảnh 480×228 để không bị cắt.
              leading: ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.asset(
                  _songArt.contains(song.code)
                      ? 'assets/songs/${song.code.replaceFirst(RegExp(r'-\d$'), '')}.png'
                      : 'assets/web/lesson-rhythm.webp',
                  width: 101,
                  height: 48,
                  fit: BoxFit.cover,
                  excludeFromSemantics: true,
                ),
              ),
              title: Text(song.title, style: serif(17)),
              subtitle: Text(
                '${song.bpm} BPM  •  Nhịp ${song.beatsPerBar}/4  •  ${song.bars} ô',
              ),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
      ],
    );
  }
}

// Mỗi bài thử nghiệm có minh họa theo tên; bài thêm sau dùng ảnh cây đàn.
const _songArt = {
  'goi-day-ho',
  'qua-nhip-cau',
  'cau-hat-dong-que',
  'nhip-mai-cheo',
  'tieng-trong-lang',
  'som-mai-ben-song',
  'hoi-mua-gat',
  'ly-cay-da-3',
  'ly-cay-da-4',
};

String _searchKey(String value) {
  var key = value.toLowerCase().replaceAll(RegExp('[\u0300-\u036f]'), '');
  const letters = {
    'a': 'àáảãạăằắẳẵặâầấẩẫậ',
    'e': 'èéẻẽẹêềếểễệ',
    'i': 'ìíỉĩị',
    'o': 'òóỏõọôồốổỗộơờớởỡợ',
    'u': 'ùúủũụưừứửữự',
    'y': 'ỳýỷỹỵ',
    'd': 'đ',
  };
  for (final entry in letters.entries) {
    key = key.replaceAll(RegExp('[${entry.value}]'), entry.key);
  }
  return key;
}
