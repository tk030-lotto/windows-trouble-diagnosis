// ════════════════════════════════════════════════════════
// STATE
// ════════════════════════════════════════════════════════
let selectedSymptoms = new Set();
let followUpAnswers  = {};
let lastResult       = null;
let isDiagnosing     = false;
let diagTimer        = null;
let diagShowTimeout  = null;
let modalReturnFocus = null;

// ════════════════════════════════════════════════════════
// SYMPTOM TOGGLE
// ════════════════════════════════════════════════════════
function toggleSymp(el, id) {
    if (selectedSymptoms.has(id)) {
        selectedSymptoms.delete(id);
        el.classList.remove('sel');
        el.setAttribute('aria-checked', 'false');
    } else {
        selectedSymptoms.add(id);
        el.classList.add('sel');
        el.setAttribute('aria-checked', 'true');
    }
    document.getElementById('sympCount').textContent = selectedSymptoms.size;
    document.getElementById('btn1next').disabled = selectedSymptoms.size === 0;
}

// ════════════════════════════════════════════════════════
// FOLLOW-UP QUESTIONS DB
// ════════════════════════════════════════════════════════
const QUESTIONS = [
    {
        id: 'boot_mode',
        triggers: ['boot_fail', 'black_screen'],
        text: '電源ボタンを押したとき、どのような状態になりますか？',
        options: [
            { id: 'power_dead',          text: '電源ランプが全く光らない（反応なし）' },
            { id: 'power_on_no_display', text: '電源ランプは点くが、画面に何も映らない' },
            { id: 'power_logo_stop',     text: 'ロゴ画面・くるくるで止まってしまう' },
        ]
    },
    {
        id: 'bsod_timing',
        triggers: ['bsod'],
        text: 'ブルースクリーンはどのタイミングで発生しますか？',
        options: [
            { id: 'bsod_boot',   text: '起動・ログイン時に毎回発生する' },
            { id: 'bsod_app',    text: '特定のアプリ・ゲームを使ったときに発生する' },
            { id: 'bsod_random', text: '不規則・ランダムに（何もしていない時も）発生する' },
        ]
    },
    {
        id: 'perf_detail',
        triggers: ['overall_slow', 'app_crash', 'memory_error'],
        text: 'タスクマネージャー（Ctrl+Shift+Esc）のパフォーマンスタブを確認すると？',
        options: [
            { id: 'cpu_maxed',    text: 'CPU使用率が常に90%以上張り付いている' },
            { id: 'ram_maxed',    text: 'メモリ使用率が常に80%以上（赤くなっている）' },
            { id: 'disk_maxed',   text: 'ディスク使用率が常に95〜100%になっている' },
            { id: 'perf_unknown', text: 'まだ確認していない' },
        ]
    },
    {
        id: 'heat_detail',
        triggers: ['fan_noise'],
        text: 'PCの発熱状況とシャットダウンの有無を教えてください',
        options: [
            { id: 'heat_severe',  text: '触れないほど熱く、突然シャットダウンすることがある' },
            { id: 'heat_moderate',text: '温かいが、強制シャットダウンはしない' },
            { id: 'heat_fanonly', text: 'それほど熱くないがファン音だけが大きい' },
        ]
    },
    {
        id: 'net_scope',
        triggers: ['no_internet'],
        text: '他のデバイス（スマホ・タブレット等）でも同じWi-Fiに接続できませんか？',
        options: [
            { id: 'net_other_ok', text: '他のデバイスは繋がる（このPCだけが問題）' },
            { id: 'net_all_fail', text: '他のデバイスも繋がらない（全体的に接続不可）' },
            { id: 'net_wired',    text: '有線LAN（ケーブル）で接続している' },
        ]
    },
    {
        id: 'wifi_condition',
        triggers: ['wifi_slow'],
        text: 'Wi-Fiの遅さや接続の問題はどのような状況で発生しますか？',
        options: [
            { id: 'wifi_location', text: '特定の部屋や場所でのみ遅い（ルーターから離れると悪化）' },
            { id: 'wifi_time',     text: '夜間や昼間など特定の時間帯に遅くなる' },
            { id: 'wifi_always',   text: '場所・時間に関わらず常時遅い・常時途切れる' },
        ]
    },
    {
        id: 'bt_detail',
        triggers: ['bluetooth_issue'],
        text: 'Bluetoothの問題の状況を教えてください',
        options: [
            { id: 'bt_pair_fail',   text: 'ペアリング（接続登録）自体ができない' },
            { id: 'bt_disconnect',  text: '一旦繋がるが頻繁に切断される' },
            { id: 'bt_not_visible', text: 'Bluetoothのスイッチがオフ/見つからない' },
        ]
    },
];

// ════════════════════════════════════════════════════════
// DIAGNOSIS DATABASE (20 cases)
// ════════════════════════════════════════════════════════
const DIAGNOSES = {

    power_failure: {
        name: '電源系統不全',
        nameEn: 'POWER SYSTEM FAILURE',
        urgency: 5,
        urgencyText: '重大（専門家への相談を推奨）',
        causes: [
            '電源ユニット（PSU）の故障または内部コネクターの接続不良',
            'コンセント・電源タップ・電源ケーブルの断線または不具合',
            'ノートPCの場合：バッテリーの著しい劣化またはACアダプターの故障',
        ],
        solutions: [
            { level: 1, text: '別のコンセントに直接（電源タップを介さず）つないで起動を試みる' },
            { level: 1, text: '充電ケーブル・電源ケーブルを本体・コンセントから抜き、30秒後に再度しっかり挿し直す' },
            { level: 2, text: 'ノートPCの場合、バッテリーを取り外せる機種であれば取り外し、ACアダプターのみで起動を試みる' },
            { level: 2, text: 'デスクトップの場合、PC背面の物理電源スイッチが「I（ON）」になっているか確認する' },
            { level: 3, text: '上記すべてで改善しない場合、電源ユニットまたはバッテリーの交換を専門店へ依頼する' },
        ],
        tip: 'PC本体に電力が届いていない可能性が高い状態です。UPS（無停電電源装置）を使用中の場合は、UPS本体のバッテリー残量・ヒューズの状態も確認してください。',
        needsProHelp: true,
        score(s, a) {
            let sc = 0;
            if (s.has('boot_fail')) sc += 5;
            if (a.boot_mode === 'power_dead')          sc += 9;
            if (a.boot_mode === 'power_on_no_display') sc -= 3;
            if (a.boot_mode === 'power_logo_stop')     sc -= 2;
            return sc;
        }
    },

    display_no_signal: {
        name: '映像信号断絶障害',
        nameEn: 'DISPLAY SIGNAL LOSS',
        urgency: 3,
        urgencyText: '中程度（まずケーブル接続を確認）',
        causes: [
            'HDMIまたはDisplayPortケーブルの接触不良・断線',
            'グラフィックドライバーの障害または更新が必要な状態',
            'モニター本体の入力ソース設定の誤り・ポートの不具合',
        ],
        solutions: [
            { level: 1, text: 'ディスプレイケーブル（HDMI/DP等）を両端から抜き差しし直す。グラグラしていないか確認' },
            { level: 1, text: 'モニターの電源が入っているか、入力ソース設定（HDMI1/DP等）が正しいかモニター側ボタンで確認する' },
            { level: 1, text: '別のケーブル、または別のポートに差し替えて試す（例：HDMI1→HDMI2、またはHDMI→DisplayPort）' },
            { level: 2, text: 'デスクトップでグラボ使用の場合、マザーボードのHDMIではなくグラフィックボード側のポートを使用しているか確認する' },
            { level: 2, text: 'PC起動音が聞こえる場合、Win+P キーを押して表示モード（複製/拡張/セカンドのみ）を切り替えてみる' },
            { level: 3, text: 'セーフモードで起動し、グラフィックドライバーをクリーン再インストールする' },
        ],
        tip: 'PCは正常に起動しているにもかかわらず映像が出ていない可能性があります。「起動音」や「Windowsの通知音」が聞こえるかどうかで切り分けることができます。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('black_screen')) sc += 6;
            if (s.has('boot_fail'))    sc += 2;
            if (a.boot_mode === 'power_on_no_display') sc += 8;
            return sc;
        }
    },

    slow_boot_syndrome: {
        name: '起動遅延症候群',
        nameEn: 'SLOW BOOT SYNDROME',
        urgency: 2,
        urgencyText: '軽度（スタートアップ整理で大幅改善）',
        causes: [
            'スタートアップアプリの過剰登録によるバックグラウンド常駐の増大',
            'HDDの断片化またはSSDの経年劣化・空き容量の枯渇',
            '未適用のWindowsアップデートによる起動時の処理追加',
        ],
        solutions: [
            { level: 1, text: 'タスクマネージャー（Ctrl+Shift+Esc）→「スタートアップ」タブで、不要なアプリを無効化する' },
            { level: 1, text: '設定→Windowsアップデートで保留中の更新をすべて適用し、再起動する' },
            { level: 1, text: '「ディスク クリーンアップ」（スタートで検索）を管理者権限で開き、システムファイルも含めてクリーンアップする' },
            { level: 2, text: 'コマンドプロンプト（管理者）で「sfc /scannow」を実行してシステムファイルの整合性を修復する' },
            { level: 2, text: '「デフラグとドライブの最適化」を実行する（HDDのみ有効・SSDは不要）' },
            { level: 3, text: 'Cドライブの空き容量が20GB以下の場合、データを移動またはSSDへの換装を検討する' },
        ],
        tip: '多くのケースでは「スタートアップアプリの無効化」と「Windowsアップデートの適用・再起動」だけで体感速度が大幅に改善します。まずこの2点から試してください。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('slow_boot'))   sc += 7;
            if (s.has('logo_freeze')) sc += 4;
            if (a.boot_mode === 'power_logo_stop') sc += 6;
            if (a.perf_detail === 'disk_maxed') sc += 4;
            if ((s.has('slow_boot') || s.has('logo_freeze')) && !s.has('bsod') && !s.has('boot_fail')) sc += 2;
            return sc;
        }
    },

    bsod_driver: {
        name: 'ドライバー衝突障害',
        nameEn: 'DRIVER CONFLICT CRASH',
        urgency: 4,
        urgencyText: '高（ドライバー更新・ロールバックで解決可能）',
        causes: [
            '不具合のあるデバイスドライバーのインストールまたは更新失敗',
            '複数のドライバー間の互換性競合（特にグラフィック・オーディオ）',
            'Windowsアップデート後の既存ドライバーとの非互換',
        ],
        solutions: [
            { level: 1, text: 'デバイスマネージャーを開き、「!」「×」マークのデバイスがないか確認する' },
            { level: 1, text: 'グラフィックドライバー（NVIDIA/AMD/Intel）を公式サイトから最新版にアップデートする' },
            { level: 2, text: '最近インストールしたソフトウェアやドライバーをアンインストールして様子を見る' },
            { level: 2, text: '設定→Windowsアップデート→「更新の履歴」→「ドライバー更新」で最近のドライバー更新をロールバックする' },
            { level: 2, text: 'イベントビューアー（Win+X→イベントビューアー）でシステムログの「エラー」を確認して原因ドライバーを特定する' },
            { level: 3, text: 'セーフモードで起動してグラフィックドライバーのクリーンインストール（DDU使用推奨）を実行する' },
        ],
        tip: 'BSODに表示されている「STOPコード」（例：DRIVER_IRQL_NOT_LESS_OR_EQUAL）をスマホで撮影してWeb検索すると、原因ドライバーを特定しやすくなります。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('bsod')) sc += 5;
            if (a.bsod_timing === 'bsod_app')  sc += 8;
            if (a.bsod_timing === 'bsod_boot') sc += 3;
            return sc;
        }
    },

    bsod_hardware: {
        name: 'ハードウェア重篤障害',
        nameEn: 'CRITICAL HARDWARE FAILURE',
        urgency: 5,
        urgencyText: '重大（早急なデータバックアップと専門診断を推奨）',
        causes: [
            'RAMモジュールの物理的な障害または接触不良',
            'ストレージ（HDD/SSD）の不良セクター発生または故障の初期段階',
            '熱暴走等による長期的なマザーボードへのダメージ蓄積',
        ],
        solutions: [
            { level: 1, text: '【最優先】重要なデータをUSBメモリや外付けHDDに今すぐバックアップする' },
            { level: 1, text: 'BSODのSTOPコードと発生状況をスマホで撮影・記録する' },
            { level: 1, text: 'Windowsメモリ診断（スタートで「mdsched」と検索して実行）でRAMエラーをチェックする' },
            { level: 2, text: 'バックアップ取得後、コマンドプロンプト（管理者）で「chkdsk C: /f /r」を実行してディスクを検査し修復を試みる（完了後再起動）' },
            { level: 2, text: 'デスクトップの場合、電源を切り、電源ケーブルを抜き、静電気に注意してRAMを1枚ずつ入れ替えてどのモジュールで再現するか確認する（※メーカーサポートや無償修理の対象外になる場合があります）' },
            { level: 3, text: 'データバックアップ完了後、速やかにメーカーサポートまたは修理専門店へ持ち込む' },
        ],
        tip: 'ランダムなBSODはハードウェアの物理的障害のサインである可能性が高く、放置するとデータ消失につながります。まず「データバックアップ」を最優先に実施してください。',
        needsProHelp: true,
        score(s, a) {
            let sc = 0;
            if (s.has('bsod')) sc += 5;
            if (a.bsod_timing === 'bsod_random') sc += 9;
            if (s.has('fan_noise'))   sc += 2;
            if (s.has('overall_slow')) sc += 1;
            return sc;
        }
    },

    thermal_overload: {
        name: '熱暴走症候群',
        nameEn: 'THERMAL OVERLOAD SYNDROME',
        urgency: 4,
        urgencyText: '高（放置するとハードウェア損傷の恐れ）',
        causes: [
            'CPU・GPUのヒートシンクおよびファン内部への埃の蓄積',
            'サーマルペースト（熱伝導グリス）の劣化・乾燥（経年3〜5年が目安）',
            '設置環境の問題：通気口のふさがれ・室温の高い場所での使用',
        ],
        solutions: [
            { level: 1, text: 'PCの通気口周辺に物がないか確認し、壁・床・障害物から10cm以上離す' },
            { level: 1, text: 'タスクマネージャーでCPU使用率が100%に張り付いているプロセスを特定して終了する' },
            { level: 2, text: 'エアダスター（缶スプレー）でPC通気口・ファン周辺の埃を外部に吹き出す' },
            { level: 2, text: '「HWMonitor」や「Core Temp」（無料ソフト）でCPU温度を計測する（アイドル40℃超・高負荷85℃超は要対処）' },
            { level: 2, text: '電源オプションを「バランス」または「省電力」プランに変更してCPUの最大クロックを抑える' },
            { level: 3, text: 'サーマルペーストの塗り替えと内部クリーニングを専門店に依頼する（3〜5年ごとが推奨）' },
        ],
        tip: '熱暴走はCPU・GPUの寿命を縮め、最悪の場合マザーボードに恒久的なダメージを与えます。まずはエアダスターによる埃の除去と、通気環境の改善から始めてください。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('fan_noise'))    sc += 6;
            if (a.heat_detail === 'heat_severe')   sc += 7;
            if (a.heat_detail === 'heat_moderate') sc += 4;
            if (a.heat_detail === 'heat_fanonly')  sc += 1;
            if (s.has('overall_slow')) sc += 2;
            if (s.has('app_crash'))    sc += 2;
            return sc;
        }
    },

    memory_exhaustion: {
        name: 'メモリ枯渇障害',
        nameEn: 'MEMORY EXHAUSTION DISORDER',
        urgency: 3,
        urgencyText: '中程度（スタートアップ整理・RAM増設で解決）',
        causes: [
            'バックグラウンド常駐アプリが多すぎてRAMが満杯の状態',
            'ブラウザ（Chrome等）の複数タブ・拡張機能による大量メモリ消費',
            '搭載RAM容量がWindowsおよびアプリの要件に対して不足している',
        ],
        solutions: [
            { level: 1, text: 'ブラウザのタブを5枚以内に絞り、不要なタブを積極的に閉じる' },
            { level: 1, text: 'タスクマネージャー→「プロセス」でメモリ使用量の多いプロセスを特定して終了する' },
            { level: 1, text: '使用していないアプリはすべて終了する（ブラウザ・Discord等は特に消費が大きい）' },
            { level: 2, text: 'タスクマネージャー→「スタートアップ」で不要なアプリの自動起動を無効化する' },
            { level: 2, text: 'Chromeの場合：設定→「パフォーマンス」→「メモリセーバー」を有効にする' },
            { level: 3, text: '現在8GB以下のRAMの場合、16GBへの増設・交換を検討する（最も根本的な解決策）' },
        ],
        tip: 'Windowsは快適動作に最低8GB（現代の基準では16GB推奨）のRAMが必要です。タスクマネージャーの「パフォーマンス」→「メモリ」でスロット空き数を確認できます。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('memory_error')) sc += 7;
            if (a.perf_detail === 'ram_maxed') sc += 8;
            if (s.has('overall_slow')) sc += 2;
            if (s.has('app_crash'))    sc += 2;
            return sc;
        }
    },

    cpu_overload: {
        name: 'CPU過負荷症候群',
        nameEn: 'CPU OVERLOAD SYNDROME',
        urgency: 3,
        urgencyText: '中程度（プロセス整理・マルウェア確認で改善）',
        causes: [
            'バックグラウンドプロセス（Windowsアップデート・Defender等）がCPUを長時間占有',
            'マルウェア（暗号資産マイニング型）による不正なCPU使用',
            'アプリのバグやループによるCPU使用率スパイク',
        ],
        solutions: [
            { level: 1, text: 'タスクマネージャーの「CPU」列でソートして使用率の高いプロセスを特定する' },
            { level: 1, text: 'Windowsセキュリティ（Windows Defender）でフルスキャンを実行してマルウェアの有無を確認する' },
            { level: 1, text: 'Windowsアップデートが実行中の場合は完了まで待つ（完了後CPU使用率は正常化する）' },
            { level: 2, text: '複数のウイルス対策ソフトが同時に動いている場合、Windows Defender以外をアンインストールする' },
            { level: 2, text: 'システムのプロパティ→パフォーマンス設定でアニメーション効果を削減する' },
            { level: 3, text: 'CPU使用率が常時90%以上で改善しない場合、PC本体の老朽化（購入から5年以上）を検討する' },
        ],
        tip: 'タスクマネージャーで「svchost.exe」がCPUを多く使っている場合、Windowsアップデートや診断サービスが原因のことが多く、しばらく（30分程度）待つと改善することがあります。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (a.perf_detail === 'cpu_maxed') sc += 10;
            if (s.has('overall_slow')) sc += 3;
            if (s.has('app_crash'))    sc += 2;
            if (sc > 0 && !s.has('fan_noise')) sc += 1;
            return sc;
        }
    },

    disk_io_bottleneck: {
        name: 'ストレージI/Oボトルネック',
        nameEn: 'STORAGE I/O BOTTLENECK',
        urgency: 3,
        urgencyText: '中程度（SSD換装が根本的な解決策）',
        causes: [
            'HDDの機械的な速度限界（SSDと比べ10〜20倍遅い）',
            'Windowsの仮想メモリ（ページファイル）がディスクを頻繁に使用している',
            'バックグラウンドでのインデックス化・Defenderスキャンによるディスク占有',
        ],
        solutions: [
            { level: 1, text: 'タスクマネージャー→「ディスク」列でディスク使用率を確認する' },
            { level: 1, text: '10〜15分そのまま待ってみる（Windowsアップデートや初回インデックス化は時間がかかる）' },
            { level: 1, text: '「ディスク クリーンアップ」でCドライブの不要ファイルを削除してI/O負荷を軽減する' },
            { level: 2, text: 'コマンドプロンプト（管理者）で「chkdsk C:」を実行してディスクエラーを確認する' },
            { level: 2, text: 'RAMを増設してページファイルの使用頻度を下げる（8GB以下の場合効果的）' },
            { level: 3, text: 'Cドライブを HDDからSSDに換装する（最も効果的な根本解決：起動が10倍以上速くなる）' },
        ],
        tip: 'ディスク使用率が常に99%の場合、HDDを使用しているなら速度限界に達しています。約8,000〜15,000円でSSDに換装すると読み書き速度の大きな向上が期待できます。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (a.perf_detail === 'disk_maxed') sc += 10;
            if (s.has('slow_boot'))    sc += 3;
            if (s.has('overall_slow')) sc += 2;
            if (sc > 0 && !s.has('memory_error')) sc += 1;
            return sc;
        }
    },

    storage_full: {
        name: 'ストレージ飽和症',
        nameEn: 'STORAGE SATURATION',
        urgency: 2,
        urgencyText: '軽度（整理・削除で即改善）',
        causes: [
            'Cドライブの使用率90%以上でWindowsの動作に影響が出ている',
            'ダウンロードフォルダ・デスクトップ・ごみ箱へのファイル蓄積',
            '「以前のバージョンのWindows」等のシステム更新残骸ファイル',
        ],
        solutions: [
            { level: 1, text: '「ディスク クリーンアップ」を管理者権限で実行し「システムファイルのクリーンアップ」も行う' },
            { level: 1, text: 'ダウンロードフォルダとごみ箱を空にする' },
            { level: 1, text: '設定→アプリ→インストール済みアプリで不要なソフトをアンインストールする' },
            { level: 2, text: '設定→システム→ストレージ→「ストレージセンサー」をオンにして自動削除を有効化する' },
            { level: 2, text: '写真・動画・ドキュメント等のデータをUSBハードディスクやOneDriveに移動する' },
            { level: 3, text: '常に空き容量が不足する場合、ストレージの換装（容量アップ）または追加を検討する' },
        ],
        tip: 'Windowsの更新・動作に影響が出始めます。Cドライブには常に20GB以上の空き容量を確保することが推奨されています。「ストレージセンサー」の有効化が最も手軽な恒久対策です。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('disk_full')) sc += 11;
            return sc;
        }
    },

    disk_failure: {
        name: 'ストレージ機能不全',
        nameEn: 'STORAGE DEVICE FAILURE',
        urgency: 4,
        urgencyText: '高（データ消失リスクあり — 早急な対処が必要）',
        causes: [
            'HDD/SSDの物理的な不良セクター発生・経年劣化による障害',
            '強制シャットダウン・停電等によるファイルシステムの破損',
            'SSDの書き込み寿命（TBW値）への到達',
        ],
        solutions: [
            { level: 1, text: '【最優先】重要なデータをUSBメモリや外付けHDDに今すぐバックアップする' },
            { level: 1, text: '「CrystalDiskInfo」（無料ソフト）でHDD/SSDの健康状態（SMART値）を確認する' },
            { level: 2, text: 'SMART値に問題がなければ、コマンドプロンプト（管理者）で「chkdsk C: /f /r」を実行してディスクを検査し修復を試みる（完了後に再起動）' },
            { level: 2, text: 'コマンドプロンプト（管理者）で「sfc /scannow」を実行してシステムファイルを修復する' },
            { level: 3, text: 'CrystalDiskInfoで「注意」または「異常」が表示されたら、ドライブの早急な交換を専門店へ依頼する' },
        ],
        tip: 'ファイルの読み書きエラーはストレージ故障の初期症状です。HDDは5〜7年、SSDは5〜10年が寿命の目安です。「異音（カコンカコン）」が聞こえる場合は即座に使用を停止してください。',
        needsProHelp: true,
        score(s, a) {
            let sc = 0;
            if (s.has('file_error'))   sc += 9;
            if (a.perf_detail === 'disk_maxed') sc += 3;
            if (s.has('slow_boot'))    sc += 2;
            if (s.has('overall_slow')) sc += 1;
            return sc;
        }
    },

    network_router: {
        name: 'ルーター起因ネットワーク障害',
        nameEn: 'ROUTER-SIDE NETWORK FAILURE',
        urgency: 2,
        urgencyText: '軽度（ルーター再起動で多くの場合解決）',
        causes: [
            'ルーター・モデムの一時的な内部エラーまたはキャッシュの過剰蓄積',
            'インターネットプロバイダー（ISP）側の障害またはメンテナンス中',
            'ルーターのファームウェアが古くなっている',
        ],
        solutions: [
            { level: 1, text: 'Wi-Fiルーターの電源ケーブルを抜き、30秒待ってから再投入する（最も効果的な手順）' },
            { level: 1, text: 'プロバイダーの公式サービス情報ページやX（旧Twitter）で障害・メンテナンス情報を確認する' },
            { level: 2, text: 'ルーターとモデムが別々の機器の場合、モデムも電源を抜いて30秒後に再起動する' },
            { level: 2, text: 'ルーターの管理画面（通常192.168.1.1または192.168.0.1）にアクセスしてファームウェアを最新版に更新する' },
            { level: 3, text: '30分以上改善しない場合、プロバイダーのサポートセンターに電話して回線側の状況を確認する' },
        ],
        tip: '他のすべてのデバイスも接続できない場合、原因はPC側ではなくルーターや回線側にあります。まずルーターの電源抜き差し（再起動）から始めてください。それだけで解決するケースが非常に多いです。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('no_internet')) sc += 4;
            if (a.net_scope === 'net_all_fail') sc += 9;
            if (s.has('wifi_slow')) sc += 2;
            return sc;
        }
    },

    network_adapter: {
        name: 'ネットワークアダプター障害',
        nameEn: 'NETWORK ADAPTER FAILURE',
        urgency: 3,
        urgencyText: '中程度（ドライバー更新・設定リセットで解決可能）',
        causes: [
            'Wi-Fiアダプタードライバーの不具合またはバージョン非互換',
            'TCP/IPスタックまたはDNSキャッシュの破損',
            'Windowsアップデート後のネットワーク設定リセット',
        ],
        solutions: [
            { level: 1, text: 'デバイスマネージャー→「ネットワークアダプター」を右クリック→「無効にする」を選択し、10秒後に「有効にする」' },
            { level: 1, text: 'コマンドプロンプト（管理者）で「netsh winsock reset」を実行して再起動する（TCP/IPスタックの修復）' },
            { level: 1, text: 'コマンドプロンプトで「ipconfig /flushdns」を実行してDNSキャッシュをクリアする' },
            { level: 2, text: 'デバイスマネージャーでネットワークアダプタードライバーを「更新」または「アンインストール後に再スキャン」する' },
            { level: 2, text: '設定→「ネットワークとインターネット」→「ネットワークの詳細設定」→「ネットワークのリセット」を試す（要再起動）' },
            { level: 3, text: '改善しない場合、USB型Wi-Fiアダプター（2,000円程度〜）を購入して代替として使用する' },
        ],
        tip: 'このPCだけ繋がらない場合、ドライバーまたはWindowsネットワーク設定の問題が最も可能性が高いです。まず「netsh winsock reset」（コマンドプロンプト管理者）から試してください。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('no_internet')) sc += 5;
            if (a.net_scope === 'net_other_ok') sc += 8;
            if (a.net_scope === 'net_wired')    sc += 5;
            if (s.has('wifi_slow')) sc += 2;
            return sc;
        }
    },

    audio_disorder: {
        name: 'オーディオ出力障害',
        nameEn: 'AUDIO OUTPUT DISORDER',
        urgency: 1,
        urgencyText: '低（設定変更・ドライバー更新で解決）',
        causes: [
            '音声出力先デバイスが別のデバイスに切り替わっている（よくあるケース）',
            'オーディオドライバーの障害またはWindowsアップデートによる非互換',
            'アプリ個別またはシステム全体のミュート設定・ボリュームミキサーの問題',
        ],
        solutions: [
            { level: 1, text: 'タスクバーの🔊スピーカーアイコンを右クリック→「サウンドの設定を開く」で出力デバイスを確認・切り替える' },
            { level: 1, text: 'ボリュームミキサー（スピーカーアイコンを右クリック→「ボリュームミキサーを開く」）で各アプリがミュートでないか確認する' },
            { level: 1, text: 'ヘッドフォン・スピーカーを一度抜き差しして、デバイスの認識を更新する' },
            { level: 2, text: 'デバイスマネージャー→「サウンド、ビデオ、およびゲームコントローラー」でオーディオデバイスのドライバーを更新する' },
            { level: 2, text: '設定→システム→サウンド→「一般的な音の問題を修正する」のトラブルシューターを実行する' },
            { level: 3, text: 'Realtek Audio Driver等を公式サイトからダウンロードしてアンインストール後に再インストールする' },
        ],
        tip: 'Windowsアップデート後に音が出なくなった場合、出力デバイスがリセットされていることがよくあります。まず「サウンドの設定」でスピーカーまたはヘッドフォンが出力先として選択されているか確認してください。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('no_sound')) sc += 12;
            return sc;
        }
    },

    usb_disconnect: {
        name: 'USB認識障害',
        nameEn: 'USB RECOGNITION FAILURE',
        urgency: 2,
        urgencyText: '軽度（ポート変更・ドライバー再インストールで解決）',
        causes: [
            'USBポートの過電流保護トリガーによる自動無効化',
            'USBデバイスのドライバーが正しくインストールされていない',
            'USB選択的サスペンド設定による省電力モードでのデバイス切断',
        ],
        solutions: [
            { level: 1, text: '別のUSBポートに差し替えてみる（前面ポートより背面ポートの方が電力が安定している）' },
            { level: 1, text: 'PC本体をシャットダウン（「再起動」ではなく「シャットダウン」）し、30秒後に起動し直す' },
            { level: 1, text: 'USBハブ経由の場合、PC本体のポートに直接接続して動作を確認する' },
            { level: 2, text: 'デバイスマネージャー→「ユニバーサルシリアルバスコントローラー」でUSBドライバーをアンインストールし、再スキャンで再インストールする' },
            { level: 2, text: '電源オプション→「プラン設定の変更」→「詳細な電源設定」→「USB設定」→「USB選択的サスペンド」を「無効」にする' },
            { level: 3, text: 'デバイスマネージャーで「!」マークのUSBコントローラーがある場合、ドライバーを更新または再インストールする' },
        ],
        tip: 'USBポートへの過電流でWindowsが自動的にポートを無効化することがあります。「通常のシャットダウン（電源ボタンを10秒長押しではなく、Windowsのスタートメニューから「シャットダウン」を実行）」後に再起動すると解決することが多いです。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('device_unrecognized')) sc += 9;
            if (s.has('keyboard_mouse'))      sc += 5;
            return sc;
        }
    },

    display_instability: {
        name: '映像出力不安定症',
        nameEn: 'DISPLAY SIGNAL INSTABILITY',
        urgency: 3,
        urgencyText: '中程度（ケーブル・ドライバー確認で改善）',
        causes: [
            'HDMIまたはDisplayPortケーブルの断線・コネクターの接触不良',
            'グラフィックドライバーのバグまたはリフレッシュレート設定の不一致',
            'モニターのパネル劣化または基板の不具合',
        ],
        solutions: [
            { level: 1, text: 'ケーブルの両端を抜き差しし直し、グラグラしていないか確認する。可能であれば別のケーブルで試す' },
            { level: 1, text: 'デスクトップ右クリック→ディスプレイ設定→「詳細ディスプレイ」でリフレッシュレートを「60Hz」に変更して様子を見る' },
            { level: 2, text: 'グラフィックドライバー（NVIDIA/AMD/Intel）を最新版に更新する、または一つ前のバージョンにロールバックする' },
            { level: 2, text: 'DDU（Display Driver Uninstaller・無料）でドライバーを削除してからクリーン再インストールする' },
            { level: 3, text: '別のモニターや別のPCで再現するか確認して、問題がモニター側にあるかPC側にあるかを特定する' },
        ],
        tip: 'ちらつきが特定のゲームや3Dアプリ起動中のみ発生する場合はGPUドライバーの問題、常時・デスクトップでも発生する場合はケーブルやモニター本体の問題の可能性が高いです。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('screen_flicker')) sc += 12;
            return sc;
        }
    },

    // ── NEW: Wi-Fi専用（wifi_slowのみ選択時のバグを修正） ──
    wifi_performance: {
        name: 'Wi-Fi低速・電波干渉症',
        nameEn: 'WI-FI PERFORMANCE DEGRADATION',
        urgency: 2,
        urgencyText: '軽度〜中程度（設置環境・チャンネル変更で改善）',
        causes: [
            '2.4GHz帯の電波干渉（近隣のWi-Fi・電子レンジ・Bluetooth機器と混雑）',
            'ルーターとPCの距離が遠い・壁・床などの障害物による電波減衰',
            'Wi-Fiアダプタードライバーの省電力設定による意図的な速度制限',
        ],
        solutions: [
            { level: 1, text: 'ルーターの近く（同じ部屋・見通しの良い場所）でスピードテストを実施して速度を確認する' },
            { level: 1, text: 'ルーターの電源を抜いて30秒後に再投入し、チャンネルと接続を再初期化する' },
            { level: 1, text: '可能であれば5GHz帯のSSID（「-5G」や「-5GHz」が末尾についたもの）に接続を切り替える' },
            { level: 2, text: 'デバイスマネージャー→ネットワークアダプター→Wi-Fiアダプターをダブルクリック→「電源の管理」→「電力の節約のためにコンピューターでこのデバイスの電源をオフにできるようにする」のチェックを外す' },
            { level: 2, text: 'ルーターの管理画面でWi-Fiチャンネルを「自動」から混雑の少ない固定チャンネル（1・6・11のいずれか）に変更する' },
            { level: 3, text: '常に遅い・改善しない場合、Wi-Fiルーターの機種変更（Wi-Fi 6/6E対応機）を検討する' },
        ],
        tip: 'Wi-Fiの速度は「ルーターからの距離」と「電波干渉」が最大の要因です。まず5GHz帯への切り替えを試してください。2.4GHzより速く、干渉も少ない帯域です（ただし距離には弱い）。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('wifi_slow')) sc += 8;
            if (s.has('wifi_slow') && !s.has('no_internet')) sc += 3; // 接続断ではなく速度問題に加点
            if (a.wifi_condition === 'wifi_location') sc += 5;
            if (a.wifi_condition === 'wifi_time')     sc += 4;
            if (a.wifi_condition === 'wifi_always')   sc += 2;
            return sc;
        }
    },

    // ── NEW: Bluetooth ──
    bluetooth_disorder: {
        name: 'Bluetooth接続断絶症',
        nameEn: 'BLUETOOTH CONNECTION DISORDER',
        urgency: 2,
        urgencyText: '軽度（ドライバー更新・再ペアリングで解決）',
        causes: [
            'Bluetoothドライバーの不具合またはWindowsアップデート後の非互換',
            '省電力設定によるBluetoothアダプターの自動スリープ',
            '2.4GHz帯Wi-FiとBluetoothの電波干渉（同一帯域を共有するため）',
        ],
        solutions: [
            { level: 1, text: '対象デバイスのペアリングを一度削除し、Bluetoothを切って入れ直してから再ペアリングする' },
            { level: 1, text: '設定→Bluetoothとデバイス→デバイスの追加、でデバイスが認識されるか確認する' },
            { level: 2, text: 'デバイスマネージャー→「Bluetooth」でアダプタードライバーを右クリック→「更新」する' },
            { level: 2, text: 'デバイスマネージャー→Bluetoothアダプター→「電源の管理」→省電力オフに設定する' },
            { level: 2, text: '設定→Windowsアップデートで最新の更新を適用してBluetoothスタックを更新する' },
            { level: 3, text: '改善しない場合、USBタイプのBluetooth子機（500〜1,500円程度）を追加して試す' },
        ],
        tip: 'Bluetoothと2.4GHz Wi-Fiは同じ周波数帯を使うため、Wi-Fiが混雑していると干渉が発生することがあります。5GHz帯のWi-Fiに切り替えるとBluetooth接続が安定するケースがあります。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('bluetooth_issue')) sc += 12;
            if (a.bt_detail === 'bt_pair_fail')   sc += 3;
            if (a.bt_detail === 'bt_disconnect')  sc += 2;
            if (a.bt_detail === 'bt_not_visible') sc += 4;
            return sc;
        }
    },

    // ── NEW: Windowsアップデート障害 ──
    windows_update_disorder: {
        name: 'Windowsアップデート障害',
        nameEn: 'WINDOWS UPDATE DISORDER',
        urgency: 2,
        urgencyText: '中程度（修復ツールで解決可能）',
        causes: [
            'Windows Update関連システムファイルの破損またはサービスの停止',
            'ディスク空き容量不足によるアップデートのダウンロード・展開失敗',
            '一時フォルダ（SoftwareDistribution）内のキャッシュ破損',
        ],
        solutions: [
            { level: 1, text: 'PCを一度シャットダウン（スリープではなく電源を切る）し、5分後に起動し直してアップデートを再試行する' },
            { level: 1, text: '設定→Windowsアップデート→「更新プログラムのトラブルシューティング」を実行する' },
            { level: 2, text: 'コマンドプロンプト（管理者）で以下を順番に実行する：<br>「net stop wuauserv」→「net stop bits」→「ren C:\\Windows\\SoftwareDistribution SD.old」→「net start wuauserv」→「net start bits」' },
            { level: 2, text: 'コマンドプロンプト（管理者）で「sfc /scannow」および「DISM /Online /Cleanup-Image /RestoreHealth」を実行してシステムを修復する' },
            { level: 2, text: 'Cドライブの空き容量を20GB以上確保してから再試行する' },
            { level: 3, text: '上記で解決しない場合、Microsoftの「Windows 11インストールアシスタント」を使用して上書きアップグレードを実行する' },
        ],
        tip: 'エラーコードが表示されている場合（例：0x80070005）、スマホでそのコードを検索するとより具体的な解決策が見つかることが多いです。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            if (s.has('update_fail')) sc += 12;
            if (s.has('slow_boot'))   sc += 1;
            if (s.has('disk_full'))   sc += 2;
            return sc;
        }
    },

    // ── NEW: マルウェア感染疑惑 ──
    malware_infection: {
        name: 'マルウェア感染疑惑',
        nameEn: 'SUSPECTED MALWARE INFECTION',
        urgency: 4,
        urgencyText: '高（早急なスキャンとパスワード変更を推奨）',
        causes: [
            '暗号資産マイニングマルウェアによる継続的なCPU・GPU不正使用',
            'バンドルソフトウェアやフィッシングサイト経由でのマルウェア侵入',
            '古いウイルス対策ソフト・定義ファイルの未更新による検知漏れ',
        ],
        solutions: [
            { level: 1, text: 'Windowsセキュリティ→ウイルスと脅威の防止→「クイックスキャン」を実行する' },
            { level: 1, text: '「Microsoft Safety Scanner」（無料・公式）をダウンロードしてフルスキャンを実行する' },
            { level: 1, text: 'タスクマネージャーで不審なプロセス（見覚えのない英数字の名前等）を特定してWeb検索する' },
            { level: 2, text: '設定→アプリで最近インストールしたアプリ一覧を確認し、身に覚えのないアプリをアンインストールする' },
            { level: 2, text: 'Windowsセキュリティ→「オフラインスキャン」を実行してシステム起動前にスキャンする' },
            { level: 3, text: '重要なパスワード（メール・SNS・銀行）を別のデバイスから変更し、必要であればWindowsの初期化（クリーンインストール：データがすべて消えます。必ず事前にバックアップを）を実施する' },
        ],
        tip: '無料ソフトウェアを非公式サイトからダウンロードした・怪しいメールの添付ファイルを開いた・身に覚えのないポップアップが出た等の心当たりがある場合はマルウェア感染の可能性があります。まずオフラインスキャンを試してください。',
        needsProHelp: false,
        score(s, a) {
            let sc = 0;
            // 複数の「不審な」症状の組み合わせで点数が上がる
            if (s.has('overall_slow') && a.perf_detail === 'cpu_maxed') sc += 8;
            if (s.has('overall_slow') && s.has('app_crash'))           sc += 3;
            if (s.has('no_internet') && s.has('overall_slow'))         sc += 2;
            // 案A: 不審な挙動が揃った場合の複合ボーナス
            if (s.has('overall_slow') && a.perf_detail === 'cpu_maxed' && s.has('app_crash')) sc += 6;
            if (s.has('overall_slow') && s.has('app_crash') && s.has('no_internet'))          sc += 2;
            // 案B: ファイルエラー＋全体遅延の組み合わせ（ランサムウェア・ファイル破壊兆候）
            if (s.has('file_error') && s.has('overall_slow')) sc += 10;
            // 単独での低スコア（他の診断が優先されるよう設計）
            if (s.has('overall_slow')) sc += 1;
            return sc;
        }
    },

};

// ════════════════════════════════════════════════════════
// STEP NAVIGATION
// ════════════════════════════════════════════════════════
function goStep2() {
    if (isDiagnosing) return;
    const activeQs = QUESTIONS.filter(q => q.triggers.some(t => selectedSymptoms.has(t)));
    const activeQIds = new Set(activeQs.map(q => q.id));
    Object.keys(followUpAnswers).forEach(qId => {
        if (!activeQIds.has(qId)) delete followUpAnswers[qId];
    });
    if (activeQs.length === 0) {
        // Skip Step 2 directly
        isDiagnosing = true;
        document.getElementById('step1').classList.add('hidden');
        markStep1Done();
        transitionToStep3();
        return;
    }
    // Build questions HTML (E-5: 既存の followUpAnswers を選択肢状態へ復元)
    let html = '';
    activeQs.forEach((q, i) => {
        html += `<div class="q-block">
            <div class="q-num">Question ${i + 1} / ${activeQs.length}</div>
            <div class="q-text" id="qtext-${q.id}">${q.text}</div>
            <div class="radio-list" role="radiogroup" aria-labelledby="qtext-${q.id}">`;
        q.options.forEach(opt => {
            const isSel = followUpAnswers[q.id] === opt.id;
            html += `<div class="radio-item${isSel ? ' sel' : ''}" data-qid="${q.id}" data-optid="${opt.id}">
                <div class="rcirc"><div class="rdot"></div></div>
                <span class="rtxt">${opt.text}</span>
            </div>`;
        });
        html += `</div></div>`;
    });

    document.getElementById('questionsArea').innerHTML = html;
    document.querySelectorAll('#questionsArea .radio-item').forEach(el => {
        el.addEventListener('click', () => selectRadio(el, el.dataset.qid, el.dataset.optid));
        makeInteractive(el, 'radio', () => el.click());
        el.setAttribute('aria-checked', el.classList.contains('sel') ? 'true' : 'false');
    });
    document.getElementById('step1').classList.add('hidden');
    document.getElementById('step2').classList.remove('hidden');

    const btnDiag = document.getElementById('btn2diag');
    if (btnDiag) btnDiag.disabled = false;

    markStep1Done();
    document.getElementById('sn2').classList.add('active');
}

function markStep1Done() {
    const sn1 = document.getElementById('sn1');
    sn1.classList.remove('active');
    sn1.classList.add('done');
    sn1.innerHTML = '✓';
    document.getElementById('sc1').classList.add('done');
}

function goStep1() {
    if (isDiagnosing) return;
    document.getElementById('step2').classList.add('hidden');
    document.getElementById('step1').classList.remove('hidden');

    const sn1 = document.getElementById('sn1');
    sn1.classList.add('active');
    sn1.classList.remove('done');
    sn1.innerHTML = '1';
    document.getElementById('sc1').classList.remove('done');
    document.getElementById('sn2').classList.remove('active');
}

function selectRadio(el, qId, optId) {
    // Deselect siblings
    el.closest('.radio-list').querySelectorAll('.radio-item').forEach(r => {
        r.classList.remove('sel');
        r.setAttribute('aria-checked', 'false');
    });
    el.classList.add('sel');
    el.setAttribute('aria-checked', 'true');
    followUpAnswers[qId] = optId;
}

function startDiagnosis() {
    if (isDiagnosing) return;
    isDiagnosing = true;
    const btnDiag = document.getElementById('btn2diag');
    if (btnDiag) btnDiag.disabled = true;
    document.getElementById('step2').classList.add('hidden');
    transitionToStep3();
}

function transitionToStep3() {
    const header = document.querySelector('header');
    if (header) header.classList.add('ecg-paused');
    document.getElementById('step3').classList.remove('hidden');
    const sn2 = document.getElementById('sn2');
    sn2.classList.remove('active');
    sn2.classList.add('done');
    sn2.innerHTML = '✓';
    document.getElementById('sc2').classList.add('done');
    document.getElementById('sn3').classList.add('active');
    runConsoleAnimation();
}

// ════════════════════════════════════════════════════════
// ACCESSIBILITY & INIT
// ════════════════════════════════════════════════════════
function makeInteractive(el, role, action) {
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', role);
    el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            action();
        }
    });
}

window.addEventListener('DOMContentLoaded', () => {
    renderHistoryPanel();
    const histToggle = document.getElementById('histToggle');
    if (histToggle) histToggle.addEventListener('click', toggleHistory);
    document.querySelectorAll('.symp-item').forEach(el => {
        el.addEventListener('click', () => toggleSymp(el, el.dataset.symp));
        makeInteractive(el, 'checkbox', () => el.click());
        el.setAttribute('aria-checked', 'false');
    });
    const btn1next = document.getElementById('btn1next');
    if (btn1next) btn1next.addEventListener('click', goStep2);
    const btn2back = document.getElementById('btn2back');
    if (btn2back) btn2back.addEventListener('click', goStep1);
    const btn2diag = document.getElementById('btn2diag');
    if (btn2diag) btn2diag.addEventListener('click', startDiagnosis);
    const confirmCancelBtn = document.getElementById('confirmCancelBtn');
    if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', closeConfirmModal);
    const confirmOkBtn = document.getElementById('confirmOkBtn');
    if (confirmOkBtn) confirmOkBtn.addEventListener('click', executeClearAllHistory);
    const confirmModal = document.getElementById('confirmModal');
    if (confirmModal) {
        confirmModal.addEventListener('click', (e) => {
            if (e.target === confirmModal) closeConfirmModal();
        });
    }
    document.addEventListener('keydown', (e) => {
        const modal = document.getElementById('confirmModal');
        if (!modal || modal.classList.contains('hidden')) return;
        if (e.key === 'Escape') {
            closeConfirmModal();
            return;
        }
        if (e.key === 'Tab') {
            const focusables = [
                document.getElementById('confirmCancelBtn'),
                document.getElementById('confirmOkBtn'),
            ].filter(btn => btn && !btn.disabled);
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });
});

// ════════════════════════════════════════════════════════
// CONSOLE ANIMATION
// ════════════════════════════════════════════════════════
function runConsoleAnimation() {
    if (diagTimer) { clearInterval(diagTimer); diagTimer = null; }
    if (diagShowTimeout) { clearTimeout(diagShowTimeout); diagShowTimeout = null; }

    const diagCount = Object.keys(DIAGNOSES).length;
    const logs = [
        'Windowsトラブル診断 v1.0  ― DIAGNOSTIC ENGINE ONLINE',
        '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
        `[SCAN] 検出された症状: ${selectedSymptoms.size} 件`,
        `[DATA] 追加回答データ: ${Object.keys(followUpAnswers).length} 件取得`,
        '[CALC] 選択された症状ルールを照合中...',
        `[MATCH] ${diagCount}種類の診断パターンとマッチングスコアを算出中...`,
        '[CROSS] 原因候補データベースと照合中...',
        '[GEN ] 処方箋（解決ステップ）を生成中...',
        '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
        '[ OK ] 診断完了  ―  レポートを生成します',
    ];

    const el = document.getElementById('consoleBox');
    el.innerHTML = '';
    let i = 0;

    diagTimer = setInterval(() => {
        if (i < logs.length) {
            const div = document.createElement('div');
            div.className = 'c-line';
            div.textContent = logs[i];
            el.appendChild(div);
            i++;
        } else {
            clearInterval(diagTimer);
            diagTimer = null;
            diagShowTimeout = setTimeout(() => {
                diagShowTimeout = null;
                try {
                    el.style.display = 'none';
                    showResult();
                } catch (e) {
                    console.warn('診断結果の表示に失敗しました:', e);
                    const resultEl = document.getElementById('resultArea');
                    if (resultEl) {
                        resultEl.textContent = '';
                        const card = document.createElement('div');
                        card.className = 'card';
                        card.textContent = '診断結果の表示中に問題が発生しました。もう一度最初からやり直してください。';
                        resultEl.appendChild(card);
                        resultEl.classList.remove('hidden');
                    }
                } finally {
                    isDiagnosing = false;
                    const btnDiag = document.getElementById('btn2diag');
                    if (btnDiag) btnDiag.disabled = false;
                }
            }, 550);
        }
    }, 260);
}

// ════════════════════════════════════════════════════════
// HISTORY MANAGEMENT
// ════════════════════════════════════════════════════════
const HIST_KEY = 'wtd_history_v1';

function isPlainObject(val) {
    return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function readJsonObjectFromStorage(key, warnLabel) {
    let data = {};
    let readFailed = false;
    try {
        const raw = localStorage.getItem(key);
        if (raw !== null) {
            const parsed = JSON.parse(raw);
            if (isPlainObject(parsed)) {
                data = parsed;
            } else {
                readFailed = true;
            }
        }
    } catch (e) {
        console.warn(`${warnLabel}の読み込みに失敗しました:`, e);
        readFailed = true;
    }
    return { data, readFailed };
}

function showStorageWarn(targetId, msg) {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
}

function clearStorageWarn(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.textContent = '';
    el.classList.add('hidden');
}

function saveToHistory(diagId, diag) {
    let hist = [];
    try {
        const parsed = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
        hist = Array.isArray(parsed) ? parsed.filter(h => isPlainObject(h)) : [];
    } catch (e) {
        console.warn('履歴の読み込みに失敗しました:', e);
        hist = [];
    }
    const ts = new Date().toLocaleString('ja-JP', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
    hist.unshift({ diagId, name: diag.name, urgency: diag.urgency, ts });
    let savedOk = true;
    try {
        localStorage.setItem(HIST_KEY, JSON.stringify(hist.slice(0, 5)));
    } catch (e) {
        console.warn('履歴の保存に失敗しました:', e);
        savedOk = false;
    }
    renderHistoryPanel(!savedOk ? 'ブラウザの保存領域に書き込めないため、診断履歴を保存できませんでした。' : '');
    return savedOk;
}

function renderHistoryPanel(writeWarnMsg) {
    let readFailed = false;
    const hist = (() => {
        try {
            const raw = localStorage.getItem(HIST_KEY);
            if (raw === null) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) {
                readFailed = true;
                return [];
            }
            const valid = parsed.filter(h => isPlainObject(h));
            if (valid.length !== parsed.length) readFailed = true;
            return valid;
        } catch (e) {
            console.warn('履歴の読み込みに失敗しました:', e);
            readFailed = true;
            return [];
        }
    })();
    const panel = document.getElementById('histPanel');
    const toggle = document.getElementById('histToggle');
    panel.textContent = '';

    if (hist.length === 0) {
        toggle.querySelector('span:first-child').textContent = '📋 過去の診断履歴はまだありません';
        const emptyEl = document.createElement('div');
        emptyEl.style.cssText = 'font-size:0.75rem;color:var(--text-muted);text-align:center;padding:6px 0;';
        emptyEl.textContent = '履歴はありません';
        panel.appendChild(emptyEl);
    } else {
        toggle.querySelector('span:first-child').textContent = `📋 過去の診断履歴（${hist.length}件）`;
        hist.forEach(h => {
            const c = URG[h.urgency] ? URG[h.urgency].color : '#3b82f6';
            const item = document.createElement('div');
            item.className = 'hist-item';

            const dot = document.createElement('div');
            dot.className = 'hist-dot';
            dot.style.background = c;

            const nameSpan = document.createElement('span');
            nameSpan.className = 'hist-name';
            nameSpan.textContent = h.name || '';

            const tsSpan = document.createElement('span');
            tsSpan.className = 'hist-ts';
            tsSpan.textContent = h.ts || '';

            item.appendChild(dot);
            item.appendChild(nameSpan);
            item.appendChild(tsSpan);
            panel.appendChild(item);
        });

        const clearBtn = document.createElement('button');
        clearBtn.className = 'btn-clear-hist';
        clearBtn.type = 'button';
        clearBtn.textContent = '🗑️ 診断履歴とチェック状態を消去する';
        clearBtn.addEventListener('click', clearAllHistory);
        panel.appendChild(clearBtn);
    }

    const warnEl = document.createElement('div');
    warnEl.id = 'histStorageWarn';
    warnEl.className = 'storage-warn hidden';
    warnEl.setAttribute('role', 'alert');
    panel.appendChild(warnEl);

    if (writeWarnMsg) {
        showStorageWarn('histStorageWarn', writeWarnMsg);
    } else if (readFailed) {
        showStorageWarn('histStorageWarn', '保存された履歴の読み込みに失敗したため、空の状態として表示しています。');
    }
}

function clearAllHistory() {
    const modal = document.getElementById('confirmModal');
    if (!modal) return;
    modalReturnFocus = document.activeElement;
    modal.classList.remove('hidden');
    const cancelBtn = document.getElementById('confirmCancelBtn');
    if (cancelBtn) cancelBtn.focus();
}

function closeConfirmModal() {
    const modal = document.getElementById('confirmModal');
    if (!modal) return;
    modal.classList.add('hidden');
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') {
        modalReturnFocus.focus();
    }
    modalReturnFocus = null;
}

function executeClearAllHistory() {
    let deleteFailed = false;
    try {
        localStorage.removeItem(HIST_KEY);
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            // 旧名称時代の残存キー（pcd_）も掃除対象として含める
            if (k && (k.startsWith('wtd_') || k.startsWith('pcd_'))) {
                keysToRemove.push(k);
            }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
    } catch (e) {
        console.warn('履歴およびチェック状態の消去に失敗しました:', e);
        deleteFailed = true;
    }
    closeConfirmModal();
    renderHistoryPanel(deleteFailed ? '保存データの消去に失敗しました。ブラウザの設定をご確認ください。' : '');
    if (!deleteFailed) {
        const histToggle = document.getElementById('histToggle');
        if (histToggle) histToggle.focus();
    }
    document.querySelectorAll('.sol-item').forEach(el => {
        el.classList.remove('done-chk');
        el.setAttribute('aria-checked', 'false');
        const chk = el.querySelector('.sol-chk');
        if (chk) chk.textContent = '';
    });
}

function toggleHistory() {
    const panel = document.getElementById('histPanel');
    const arrow = document.getElementById('histArrow');
    const toggle = document.getElementById('histToggle');
    panel.classList.toggle('hidden');
    const isHidden = panel.classList.contains('hidden');
    arrow.textContent = isHidden ? '▼' : '▲';
    if (toggle) toggle.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
}

// ════════════════════════════════════════════════════════
// RESULT DISPLAY
// ════════════════════════════════════════════════════════
const URG = {
    1: { color: '#10b981', barGrad: 'linear-gradient(90deg, #059669, #10b981)' },
    2: { color: '#3b82f6', barGrad: 'linear-gradient(90deg, #2563eb, #3b82f6)' },
    3: { color: '#f59e0b', barGrad: 'linear-gradient(90deg, #d97706, #f59e0b)' },
    4: { color: '#f97316', barGrad: 'linear-gradient(90deg, #ea580c, #f97316)' },
    5: { color: '#ef4444', barGrad: 'linear-gradient(90deg, #dc2626, #ef4444)' },
};

function runDiagnosisAll() {
    const scores = {};
    for (const [id, diag] of Object.entries(DIAGNOSES)) {
        scores[id] = diag.score(selectedSymptoms, followUpAnswers);
    }
    return Object.entries(scores)
        .sort((a, b) => b[1] - a[1])
        .filter(([, sc]) => sc > 0);
}

function showResult() {
    const ranked = runDiagnosisAll();
    const resultEl = document.getElementById('resultArea');

    if (ranked.length === 0) {
        resultEl.innerHTML = `<div class="card" style="text-align:center;padding:30px;">
            <p style="color:var(--text-muted)">症状の組み合わせから診断を特定できませんでした。<br>もう一度最初からお試しください。</p>
            <br><button class="btn-retry" data-action="reset">← 最初からやり直す</button>
        </div>`;
        resultEl.querySelectorAll('[data-action="reset"]').forEach(btn => btn.addEventListener('click', resetAll));
        resultEl.classList.remove('hidden');
        return;
    }

    const diagId = ranked[0][0];
    const diag = DIAGNOSES[diagId];
    const urg  = URG[diag.urgency];
    lastResult = { diag, diagId };
    const historySaved = saveToHistory(diagId, diag);

    // Urgency dots
    let dotsHtml = '';
    for (let d = 1; d <= 5; d++) {
        dotsHtml += `<div class="urg-dot" style="${d <= diag.urgency ? `background:${urg.color}` : ''}"></div>`;
    }

    // Causes
    const causesHtml = diag.causes.map((c, i) =>
        `<div class="cause-item"><div class="cause-rank">${i+1}</div><div>${c}</div></div>`
    ).join('');

    // Solutions
    const diffLbls  = { 1: '難易度 ★☆☆ セルフ対応（基本）', 2: '難易度 ★★☆ セルフ対応（中級）', 3: '難易度 ★★★ 上級・専門店推奨' };
    const diffCls   = { 1: 'd1', 2: 'd2', 3: 'd3' };
    const storageKey = `wtd_${diagId}`;
    const { data: savedChks, readFailed: chkReadFailed } = readJsonObjectFromStorage(storageKey, 'チェック状態');

    const solsHtml = diag.solutions.map((sol, i) => {
        const done = savedChks[i] === true;
        return `<div class="sol-item ${done ? 'done-chk' : ''}" data-storage-key="${storageKey}" data-sol-idx="${i}">
            <div class="sol-chk">${done ? '✓' : ''}</div>
            <div class="sol-body">
                <div class="sol-diff ${diffCls[sol.level]}">${diffLbls[sol.level]}</div>
                <div class="sol-txt">${sol.text}</div>
            </div>
        </div>`;
    }).join('');

    // Warning
    const warnHtml = diag.needsProHelp ? `<div class="warn-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <div><strong>専門家への相談を推奨</strong>　この診断はハードウェアの物理的な問題を示唆しています。まずデータバックアップを最優先にした上で、メーカーサポートまたは修理専門店へのご相談をお勧めします。</div>
    </div>` : '';

    // Tip
    const tipHtml = `<div class="tip-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <div><strong>Windowsトラブル診断 からのヒント</strong>　${diag.tip}</div>
    </div>`;

    let resultHtml = `
        <div class="common-notice">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <div>操作の前に、重要なデータのバックアップを取ってください。手順は参考情報です。</div>
        </div>

        <div class="diag-card">
            <div class="diag-bar" style="background:${urg.barGrad}"></div>
            <div class="diag-body">
                <div class="diag-en">${diag.nameEn}</div>
                <div class="diag-ja">${diag.name}</div>
                <div class="urg-row">
                    <div class="urg-lbl">緊急度</div>
                    <div class="urg-dots">${dotsHtml}</div>
                    <div class="urg-txt" style="color:${urg.color}">${diag.urgencyText}</div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="sec-title">原因候補（上位 ${diag.causes.length} 件）</div>
            <div class="cause-list">${causesHtml}</div>
        </div>

        <div class="card">
            <div class="sec-title">処方箋 ― 解決ステップチェックリスト</div>
            ${solsHtml}
            <p id="chkSaveNote" style="font-size:0.7rem;color:var(--text-muted);margin-top:12px;text-align:center;">✓ チェックした項目はブラウザに自動保存されます</p>
            <div id="solSaveWarn" class="storage-warn hidden" role="alert"></div>
        </div>

        ${warnHtml}${tipHtml}
    `;

    // セカンドオピニオン
    if (ranked.length >= 2) {
        const [soId, soScore] = ranked[1];
        const soDiag = DIAGNOSES[soId];
        const scoreDiff = ranked[0][1] - soScore;
        // スコア差5点以内を僅差の目安とし、次点候補をセカンドオピニオンとして提示する（主要症状1件や追加質問1問の重みがおおむね5〜9点のため、判断が分かれやすい範囲を拾う閾値）
        if (scoreDiff <= 5) {
            resultHtml += `<div class="so-card">
                <div class="so-badge">セカンドオピニオン</div>
                <div class="so-body">
                    <div class="so-name">${soDiag.name}</div>
                    <div class="so-note">スコア差が僅差のため、こちらの診断も参考にしてください</div>
                </div>
            </div>`;
        }
    }

    resultHtml += `
        <button class="btn-x" data-action="share-x">
            <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            診断結果をXでシェアする
        </button>
        <button class="btn-retry" data-action="reset">← 最初からやり直す</button>
    `;
    resultEl.innerHTML = resultHtml;
    resultEl.classList.remove('hidden');
    if (!historySaved) {
        showStorageWarn('solSaveWarn', 'ブラウザの保存領域に書き込めないため、履歴やチェック状態は保存されません（プライベートモードや容量上限をご確認ください）。');
    } else if (chkReadFailed) {
        showStorageWarn('solSaveWarn', '保存されていたチェック状態の読み込みに失敗したため、未チェック状態で表示しています。');
    }
    resultEl.querySelectorAll('.sol-item').forEach(el => {
        el.addEventListener('click', () => toggleSolution(el, el.dataset.storageKey, Number(el.dataset.solIdx)));
        makeInteractive(el, 'checkbox', () => el.click());
        el.setAttribute('aria-checked', el.classList.contains('done-chk') ? 'true' : 'false');
    });
    resultEl.querySelectorAll('[data-action="share-x"]').forEach(btn => btn.addEventListener('click', shareOnX));
    resultEl.querySelectorAll('[data-action="reset"]').forEach(btn => btn.addEventListener('click', resetAll));
}

// ════════════════════════════════════════════════════════
// CHECKLIST PERSISTENCE
// ════════════════════════════════════════════════════════
function toggleSolution(el, storageKey, idx) {
    el.classList.toggle('done-chk');
    const isDone = el.classList.contains('done-chk');
    el.querySelector('.sol-chk').textContent = isDone ? '✓' : '';
    el.setAttribute('aria-checked', isDone ? 'true' : 'false');
    const { data: saved } = readJsonObjectFromStorage(storageKey, 'チェック状態');
    saved[idx] = isDone;
    try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
        clearStorageWarn('solSaveWarn');
    } catch (e) {
        console.warn('チェック状態の保存に失敗しました:', e);
        showStorageWarn('solSaveWarn', 'ブラウザの保存領域に書き込めないため、チェック状態は再読み込み後に保持されません。');
    }
}

// ════════════════════════════════════════════════════════
// SHARE & RESET
// ════════════════════════════════════════════════════════
function shareOnX() {
    if (!lastResult) return;
    const { diag } = lastResult;
    const txt = `【Windowsトラブル診断 診断結果】\n診断名：${diag.name}\n緊急度：${diag.urgency}/5\n\n解決ステップを確認しました✅\n#Windowsトラブル診断 #PCトラブル #Windows`;
    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(txt)}&url=${encodeURIComponent('https://note.com/zero_ai_dev')}`, '_blank', 'noopener,noreferrer');
}

function resetAll() {
    if (diagTimer) { clearInterval(diagTimer); diagTimer = null; }
    if (diagShowTimeout) { clearTimeout(diagShowTimeout); diagShowTimeout = null; }
    isDiagnosing = false;
    const btnDiag = document.getElementById('btn2diag');
    if (btnDiag) btnDiag.disabled = false;

    selectedSymptoms.clear();
    followUpAnswers = {};
    lastResult = null;

    document.querySelectorAll('.symp-item').forEach(el => {
        el.classList.remove('sel');
        el.setAttribute('aria-checked', 'false');
    });
    document.getElementById('sympCount').textContent = '0';
    document.getElementById('btn1next').disabled = true;

    const header = document.querySelector('header');
    if (header) header.classList.remove('ecg-paused');

    document.getElementById('step3').classList.add('hidden');
    document.getElementById('step2').classList.add('hidden');
    document.getElementById('step1').classList.remove('hidden');
    document.getElementById('resultArea').classList.add('hidden');
    document.getElementById('resultArea').innerHTML = '';
    document.getElementById('consoleBox').style.display = '';

    ['sn1','sn2','sn3'].forEach((id, i) => {
        const el = document.getElementById(id);
        el.classList.remove('active','done');
        el.innerHTML = i + 1;
    });
    document.getElementById('sc1').classList.remove('done');
    document.getElementById('sc2').classList.remove('done');
    document.getElementById('sn1').classList.add('active');
}
