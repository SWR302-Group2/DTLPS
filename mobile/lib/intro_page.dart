import 'package:material_ui/material_ui.dart';

import 'widgets.dart';

const _steps = [
  (
    Icons.repeat,
    'Tập từng đoạn',
    'Chọn đoạn ngắn, giảm tốc độ và nghe mẫu. Gảy theo các nốt sáng trên bản tập, rồi lặp lại đoạn đó khi cần.',
  ),
  (
    Icons.mic_none,
    'Biết nốt nào cần sửa',
    'Đặt micro gần đàn, hiệu chỉnh 8 nhịp rồi gảy theo. Cuối lượt, xem nốt nào gảy sớm, trễ hoặc lệch cao độ.',
  ),
  (
    Icons.insights_outlined,
    'Theo dõi tiến độ',
    'Mở Tiến độ để xem các lượt đã lưu và biết bài nào cần luyện thêm.',
  ),
];

const _questions = [
  (
    'Cần chuẩn bị gì để luyện?',
    'Mở bài để nghe mẫu. Khi muốn tập với micro, đặt thiết bị gần đàn và cấp quyền khi được hỏi.',
  ),
  (
    'Cổ tranh dùng được không?',
    'Chọn Cổ tranh để nghe bài mẫu. Tính năng Tập với micro dành cho đàn tranh.',
  ),
  (
    'Chưa bật micro có tập được không?',
    'Có. Chọn đoạn và tốc độ, bấm Nghe mẫu rồi gảy theo các nốt sáng trên màn hình.',
  ),
  (
    'Khi nào nên hiệu chỉnh lại?',
    'Khi đổi micro hoặc nhiều nốt vẫn bị báo sớm hay trễ dù bạn gảy theo nhịp.',
  ),
  (
    'Âm thanh và tiến độ được lưu ở đâu?',
    'Tiếng đàn được xử lý ngay trên thiết bị và app chỉ lưu kết quả.',
  ),
];

class IntroPage extends StatelessWidget {
  const IntroPage({super.key, required this.onChoose, required this.onAdmin});

  final VoidCallback onChoose, onAdmin;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
    children: [
      const PageIntro(
        icon: Icons.auto_stories_outlined,
        eyebrow: 'GIỚI THIỆU DỰ ÁN',
        title: 'Một chỗ để tự luyện đàn tranh',
        text: 'Tiếng Tranh giúp người mới nghe mẫu, luyện từng đoạn và xem lại kết quả sau mỗi lượt tập.',
      ),
      Align(
        alignment: Alignment.centerLeft,
        child: FilledButton.icon(
          onPressed: onChoose,
          icon: const Icon(Icons.arrow_forward),
          label: const Text('Chọn bài tập'),
        ),
      ),
      const SizedBox(height: 12),
      for (final (icon, title, text) in _steps)
        Panel(
          child: ListTile(
            contentPadding: EdgeInsets.zero,
            leading: CircleAvatar(
              backgroundColor: mint,
              child: Icon(icon, color: jade, size: 20),
            ),
            title: Text(title),
            subtitle: Text(text),
          ),
        ),
      _heading('Đàn tranh Việt Nam'),
      Panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Đàn tranh là nhạc cụ dây gảy có thân dài bằng gỗ. Mỗi dây đi qua một ngựa đàn có thể dịch chuyển để chỉnh cao độ.',
            ),
            const Divider(height: 24),
            _technique(
              'Tay phải',
              'Gảy dây phía bên phải ngựa đàn. Mỗi lần chạm dây, một nốt bật lên.',
              'assets/web/technique-right.webp',
            ),
            const Divider(height: 24),
            _technique(
              'Tay trái',
              'Nhấn dây phía bên trái ngựa đàn để uốn cao độ, rung nhẹ để làm tiếng ngân.',
              'assets/web/technique-left.webp',
            ),
          ],
        ),
      ),
      _heading('Đàn tranh trong Đờn ca tài tử Nam Bộ'),
      const Padding(
        padding: EdgeInsets.only(bottom: 12),
        child: Text(
          'Đàn tranh cùng các nhạc cụ khác đệm cho lời ca và hòa tấu trong sinh hoạt tài tử Nam Bộ.',
        ),
      ),
      _figure(
        'assets/web/tai-tu-marseille-1906.webp',
        'Ban tài tử Nguyễn Tống Triều tại hội chợ Marseille',
        'Marseille, 1906',
        'Ban tài tử Nguyễn Tống Triều tại hội chợ. Ảnh tư liệu từ Wikimedia Commons.',
      ),
      _figure(
        'assets/web/tai-tu-sai-gon-1911.webp',
        'Ban đờn ca tài tử Sài Gòn trong ảnh tư liệu',
        'Sài Gòn, 1911',
        'Ban đờn ca tài tử Sài Gòn. Ảnh tư liệu từ Wikimedia Commons.',
      ),
      Panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('2013', style: serif(24)),
            const SizedBox(height: 4),
            const Text(
              'UNESCO ghi danh nghệ thuật Đờn ca tài tử Nam Bộ. Hồ sơ di sản ghi nhận đàn tranh 16 dây trong dàn nhạc tài tử.',
            ),
          ],
        ),
      ),
      _heading('Trước khi luyện'),
      _figure(
        'assets/web/microphone-setup.webp',
        'Minh họa đàn tranh và micro đặt bên cạnh',
        'Đặt micro gần đàn',
        'Nếu tín hiệu báo Nhiễu, giảm tiếng nền rồi kiểm tra lại micro.',
      ),
      Panel(
        padding: 4,
        child: Column(
          children: [
            for (final (title, text) in _questions)
              ExpansionTile(
                title: Text(title),
                shape: const Border(),
                childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
                children: [Text(text)],
              ),
          ],
        ),
      ),
      TextButton(onPressed: onAdmin, child: const Text('Quản trị thư viện')),
    ],
  );

  Widget _technique(String title, String text, String asset) => Row(
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
            Text(text, style: const TextStyle(color: muted, fontSize: 13)),
          ],
        ),
      ),
      const SizedBox(width: 12),
      ClipRRect(
        borderRadius: BorderRadius.circular(10),
        child: Image.asset(
          asset,
          width: 108,
          height: 72,
          fit: BoxFit.cover,
          excludeFromSemantics: true,
        ),
      ),
    ],
  );

  Widget _heading(String title) => Padding(
    padding: const EdgeInsets.only(top: 8, bottom: 10),
    child: Semantics(header: true, child: Text(title, style: serif(22))),
  );

  Widget _figure(
    String asset,
    String label,
    String title,
    String text,
  ) => Panel(
    padding: 0,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Image.asset(asset, semanticLabel: label, fit: BoxFit.cover),
        Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
              Text(text, style: const TextStyle(color: muted, fontSize: 13)),
            ],
          ),
        ),
      ],
    ),
  );
}
