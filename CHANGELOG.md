# Changelog

## 0.53.0
- В редакторе штатного дашборда добавлены ручки изменения размеров: правый край — ширина по колонкам ряда, нижний — высота содержимого, нижний правый угол — оба размера. Предпросмотр во время движения, запись только кнопкой «Сохранить».
- Escape, отмена указателя, потеря захвата/фокуса, изменение окна или исчезновение гаджета отменяют текущий жест. Возврат мыши в исходную точку сохраняет исходные размеры и авто-высоту.
- Ручки доступны с клавиатуры: влево/вправо — одна колонка, вверх/вниз — 10 px, с Shift — 50 px. В узком одноколоночном режиме доступна нижняя ручка; ручной ввод размеров сохранён.
- Используется прежний формат раскладок v3. Нет миграции при открытии, дополнительных разрешений, запросов Jira или пересоздания iframe; прежние ширины, высоты, порядок, архив и защита конфликтов сохранены.

## 0.52.0
- Личная высота области содержимого каждого гаджета штатного дашборда: целое число от 120 до 3000 px либо штатная авто-высота. Заголовок остаётся видимым, длинное содержимое прокручивается.
- Высота хранится вместе с раскладкой по Jira, пользователю и ID дашборда; сохраняется при перемещении, изменении колонок, экспорте и восстановлении. «Авто-высота», отмена и «Вид Jira» возвращают штатное поведение.
- Раскладки v1/v2 читаются с прежними ширинами, порядком, колонками и автоматической высотой, без перезаписи при открытии. Формат v3 записывается только по явному действию пользователя.
- Только CSS, без запросов к Jira, пересоздания iframe и изменения исходных inline styles. Проверены прокрутка высокого iframe, сохранность черновика, повторное открытие, неверные значения и прежние настройки.

## 0.51.0
- Личная раскладка штатного дашборда: от 1 до 12 колонок для каждого ряда, любая целая ширина гаджета в колонках своего ряда. Поддержаны пять гаджетов по 1/5 и сочетание 2/5 + 3/5 рядом с рядами другого формата.
- При изменении числа колонок ширины пересчитываются пропорционально с округлением; переполнение переносится на следующий ряд. Границы соседних рядов сохраняются, доступны прежние переносы и отмена.
- Сохранённые раскладки 0.50.0 читаются с прежними пропорциями без автоматической перезаписи. Новый формат сохраняется только по явному действию; старые архивы поддержаны, новые сохраняют колонки рядов.
- Изменяется только CSS: без запросов Jira, переноса или перезагрузки iframe. Существующие настройки, область хранения и защита конфликтов сохранены.

## 0.50.0
- Личная раскладка встроенных дашбордов Jira Server/Data Center: перетаскивание собственными ручками JBP, перестановка кнопками, ширина ⅓ / ½ / ⅔ / весь ряд и начало новой строки.
- Сохранение только в браузере, отдельно по адресу Jira, пользователю и ID дашборда. «Вид Jira» возвращает штатную геометрию, сохраняя личный вариант для повторного включения.
- CSS-сетка не перемещает и не пересоздаёт DOM/iframe гаджетов. Модуль не обращается к API Jira и не вызывает штатное сохранение layout; собственные обновления гаджетов не отключаются.
- Проверка поддерживаемой разметки, ранняя защита от штатного drag/keyboard-переноса и конфликтов вкладок. Неизвестная разметка, смена пользователя или несовпадение ID не получают чужую раскладку.
- Экспорт, выборочное восстановление и возврат из копии через существующий архив настроек; новые ревизии защищают открытые редакторы. Остальные настройки не меняются.
- Офлайн-проверки: смешанная сетка, drag/клавиатура, сохранение и отказ записи, iframe и черновики, восстановление штатного вида, новые/исчезнувшие гаджеты, смена пользователя/дашборда и отсутствие запросов Jira.

## 0.49.0
- Вместо ошибочно добавленного анализа связей — сравнение метрик по типам задач: количество завершённых, среднее время, медиана и P85, выбор Fix Version и общего периода дашборда.
- Время от создания до завершения либо Cycle Time по рабочим/конечным статусам. Общий рабочий календарь, часы или явно определённые дни, размер выборки и неполнота истории.
- Fix Version добавлен к существующей ручной загрузке; выбор релиза, процесса и единиц пересчитывается локально. Нет фоновых запросов, запросов на каждый тип или отдельных загрузок каталога релизов.
- Анализ родительских/прямых связей, его экспорт и дополнительные поля Parent/Epic Link удалены из дашборда метрик. Остальные функции связей плагина не затронуты.
- Место, ширина и видимость прежнего виджета переходят новому; старые архивы и представления поддерживаются, остальные настройки сохранены. Новый отчёт доступен в JSON, Markdown и HTML.

## 0.48.1
- Статистика связей переименована в «Связанные задачи по типам»: нейтральные подписи учитываемых и целевых задач в интерфейсе, детализации и отчётах. Можно выбирать любые разные типы issue, например Task по Story; Bug/Feature/Epic — частный случай.
- Выбранные типы, правила связей, раскладки, представления и формат архивов сохранены. Изменений в запросах Jira нет.

## 0.48.0
- Виджет «Баги по фичам и Epic»: родительская иерархия и выбранные прямые связи Jira, настраиваемые типы багов/фич, фильтр конкретного ключа и периода создания.
- Уникальные баги, открытые и завершённые сейчас, созданные в периоде; переход к задачам и объяснение с цепочкой родителей/типом связи. Общий итог исключает дубли между фичами и Epic.
- Parent и выбранное дополнительное поле Epic Link загружаются в существующих запросах ручного обновления. Нет фонового опроса, поиска внешних родителей или запросов на каждую задачу; неполнота и циклы обозначаются.
- Правила связей сохраняются в профиле доски, личных представлениях и резервном архиве. Старые настройки и виды совместимы. Отчёт доступен в JSON, Markdown и HTML для Confluence.

## 0.47.0
- Личная раскладка дашборда метрик: ширина каждого виджета ⅓, ½, ⅔ или весь ряд, начало нового ряда и порядок; сохраняется для доски и в именованных представлениях.
- Перекрёстная статистика по типам задач, текущим статусам и исполнителям: количество, медиана и P85 основного процесса, фильтры типов и периода, переход к задачам и экспорт отчёта.
- Все изменения раскладки и сравнения вычисляются локально по загруженным данным; без запросов к Jira. Старые профили, представления и настройки сохраняются; новые параметры включены в резервные копии.
- Защита сохранения профиля от одновременной записи из другой вкладки, включая встроенный режим.
- Благодарность Павлу Кузякину со ссылкой на Производственный календарь РФ в настройках праздников. Явное согласие на API остаётся обязательным.

## 0.46.0
- Общий рабочий календарь (по умолчанию выключен): дни недели, часовой пояс, интервал дня, праздники, дополнительные рабочие и сокращённые даты.
- Единый расчёт длительностей на карточках, в Sprint Report, обзоре, аналитике процессов, сигналах команды и прогнозе. Даты сроков, счётчики, оценки и трудозатраты не меняются. Календари отдельных досок сохраняются.
- При общем календаре карточки используют историю из существующего запроса Jira вместо готовых длительностей Timepiece. Правки календаря пересчитываются по кэшу без дополнительных запросов.
- Необязательная ручная загрузка календаря РФ calendar.kuzyak.in: отдельное явное согласие, разрешение браузера, предпросмотр, кэш на сутки, отзыв разрешения. Ни подписки, ни фоновых запросов; данные Jira не отправляются.
- Импорт дат дополняет черновик без удаления ручных исключений; конфликты блокируют применение. Разрешение внешнего сервиса не переносится при восстановлении настроек.

## 0.45.0
- Настраиваемое предупреждение перед сроком: от 0 до 365 календарных дней, метки остатка дней и «СРОК СЕГОДНЯ».
- Единое поле для просрочки и предупреждения: Due Date или ID пользовательского поля даты / даты и времени; подсказки из уже загружаемого справочника.
- Предупреждение по умолчанию выключено. Текущие настройки, отдельный переключатель просрочки и исключение завершённых задач сохранены.
- Изменение порога и переключателя пересчитывает метки по кэшу. Пользовательское поле включается в существующий запрос карточки; отдельных запросов и нового фонового опроса нет. Календарные расчёты устойчивы к переходу на летнее время.

## 0.44.0 — 2026-11-28

- Локальный конструктор шаблонов: строка, многострочный текст, число, дата, список и переключатель; обязательность, подсказки, примеры и значения по умолчанию.
- Именованные условия «заполнено/включено» и «равно», вложенные разделы, проверка структуры и определений без выполнения кода. Неактивные разделы не требуют заполнения своих переменных.
- Заготовки Task, Bug и Epic открываются как новые личные шаблоны и сохраняются только по кнопке. Старые шаблоны не меняют поведение.
- Архив v4 сохраняет определения конструктора с предпросмотром конфликтов и откатом; чтение v1–v3 сохранено. Все операции локальные, дополнительных запросов к Jira нет.

## 0.43.0 — 2026-11-28

- Общая локальная библиотека ответов ИИ: поиск по ключу/названию, фильтр состояния, исходный контекст, удаление и переход к задаче.
- Сравнение исходного и предложенного описания, признак изменившегося или непроверенного контекста. Перенос в открытый текстовый редактор сохраняет прежний текст и новую версию в черновиках; пометка об ИИ обязательна.
- Выборочный архив v3: ответы ИИ по отдельным записям, исходные описания/критерии по отдельной отметке. Импорт v1/v2 сохранён; предпросмотр конфликтов и откат не возобновляют публикацию.
- Активные и неопределённые отправки защищены от замены. Восстановленные ответы заблокированы для публикации с сохранением прежнего состояния. Фоновых запросов и изменений текущих настроек нет.

## 0.42.0 — 2026-11-28

- Личные шаблоны с привязкой к проекту и типу задачи, переменными {{Имя}}, предпросмотром и критериями проверки ИИ. Замена поля сохраняет предыдущий текст в черновиках.
- ИИ-помощник открытой задачи: проверка описания и подготовка новой редакции, выбор критериев из шаблона, явное согласие на отправку показанного контекста.
- Локальное сохранение ответов и правок; публикация комментария отдельной кнопкой от текущего пользователя с обязательной пометкой об ИИ. Неопределённые отправки не повторяются автоматически.
- Фоновых запросов нет. Полные поля читаются только кнопкой, публикация проверяет пользователя; используется общий бюджет Jira. Настройки ИИ и существующие личные данные сохраняются.

## 0.41.1 — 2026-11-28

- Проверка встроенной справки учитывает новый раздел быстрой навигации. Выпуск 0.41.0 был остановлен CI до публикации архива.

## 0.41.0 — 2026-11-28

- Быстрая навигация: локальный поиск задач, разделов и личных представлений; переход по точному ключу без проверки на сервере.
- История до 50 посещённых задач и настраиваемое сочетание клавиш включаются отдельно; редакторы защищены от перехвата.
- Возврат к позиции доски в той же вкладке при неизменных фильтрах. Без фоновых запросов или предзагрузки.
- Настройки навигации включены в выборочный архив v2 с предпросмотром и откатом; импорт v1 сохранён. История и позиции не экспортируются, старые настройки и напоминания не меняются.

## 0.40.0 — 2026-11-28

- Выборочный архив личного пространства: представления досок, шаблоны, черновики, очереди и напоминания по пользователям текущей Jira. Личные тексты экспортируются только при явном выборе.
- Предпросмотр добавлений, совпадений и конфликтов; текущие данные сохраняются по умолчанию. Проверки формата, лимитов, адреса Jira и изменений других вкладок до применения.
- Атомарная копия перед импортом и выборочный откат неизменённых групп. Старые настройки и форматы их архивов не меняются.
- Импортированные и возвращённые напоминания приостановлены с сохранением даты; нетронутые продолжают работать. Повторное применение запрещено, сетевых запросов нет.


## 0.39.0 — 2026-11-28

- Исправлено чтение черновиков внутри общей блокировки хранилища в настоящем service worker; добавлена проверка с реальными API расширения.

- Личная очередь задач: закрепление с карточки, страницы или по ключу; состояния, заметки, фильтры и защита конфликтов вкладок.
- Отложенные локальные напоминания: дата/время, через час, завтра, перенос и завершение. Расписание восстанавливается после запуска, уведомления не раскрывают содержимое задач.
- Обзор изменений выбранных задач с точкой «Просмотрено», источником и временем каждого поля. Неизвестные и отсутствующие данные не считаются удалением или отсутствием изменений.
- Ручное обновление до 50 задач: проверка пользователя и один ограниченный запрос полей через существующий бюджет. Фонового опроса нет; старые настройки, черновики и расписания сохранены.


## 0.38.0 — 2026-11-28

- Локальные черновики комментариев, описаний и заголовков текстовых редакторов Jira. Подтверждение записи, повтор после ошибки и восстановление через библиотеку после перезагрузки.
- Независимые копии вкладок; закрытие формы, очистка поля и попытка отправки не удаляют последнюю сохранённую копию. Перед восстановлением сохраняется текст открытого поля.
- Личные шаблоны задач и комментариев: предпросмотр, редактирование, добавление фрагмента и заполнение пустых заголовка/описания. Отправка остаётся штатной функцией Jira.
- Данные разделены по серверу и пользователю; прежние настройки не изменяются. Новых HTTP-запросов и разрешений нет. Rich text поддерживается через переключение в текстовый режим; локальные тексты исключены из существующих архивов и ИИ.

## 0.37.0 — 2026-11-28

- Личные представления доски и бэклога: локальные фильтры, сохранённые наборы, счётчик скрытых карточек и быстрый сброс. Неизвестные значения не исключают задачи.
- «Почему задачи нет?» объясняет личную фильтрацию, отличает её от скрытия самой Jira и использует доступную конфигурацию колонок. Непроверенные права, серверный фильтр и индекс явно отмечены.
- Настраиваемый контекст карточки: выбор и порядок полей, существующие поля родителей, дата кэша и ссылка на задачу; закрытие возвращает фокус на карточку.
- Новые функции не создают запросов к Jira. Настройки отделены по серверу, пользователю и доске; конфликты вкладок и ошибки записи не затирают сохранённое. Поддержаны резервная копия и выборочное восстановление.

## 0.36.0 — 2026-11-28

- Объяснимые сигналы внимания: превышение SLE, текущие блокировки, рост очередей ожидания, повторные входы и выходы из конечных статусов. У каждого — факт, правило срабатывания, рекомендация проверки и конкретные задачи.
- Карта времени процесса: первые/повторные посещения, длительность по статусам в выбранном календаре, доли и исходные интервалы задач. Роли «активная работа» / «ожидание» назначаются командой и сохраняются для доски.
- Автоматический сигнал возраста требует 20 завершённых задач; очередь — двух недель последовательного роста с явными порогами. Неполная история исключена, причинность и трудозатраты не выводятся из времени статусов.
- Сигналы и карта включены в предпросмотр, Markdown/Confluence, JSON и PNG-экспорт карты. Роли статусов сохраняются в резервной копии.


## 0.35.0 — 2026-11-28

- Окно «Поделиться отчётом»: предпросмотр, выбор разделов и шаблоны «Краткий статус» / «Отчёт для ретроспективы».
- Копирование форматированного HTML и текста для вставки в Confluence; копирование Markdown и скачивание .md. Ссылки на задачи сохраняются, специальные символы экранируются.
- Выбор видимых графиков и ZIP с PNG шириной 1280 px: название, период, пояснения, выбранные единицы/спринт и легенда; report.md с относительными ссылками на изображения.
- Экспорт фиксирует загруженные данные, пользовательские правила метрик, календарь и фильтры без повторных запросов Jira. Обработка недоступного буфера обмена, клавиатура и мобильный интерфейс.


## 0.34.2 — 2026-11-28

- Компактный конструктор метрик: основные поля сразу, дополнительные правила, календарь и предпросмотр в сворачиваемых блоках с актуальными настройками в заголовках. Поиск скрыт в коротких списках.
- Подписи осей измеряются до размещения: даты сокращены до ДД.ММ, диапазоны без лишних десятичных знаков, пересекающиеся подписи пропускаются; полные значения сохранены в подсказках и таблицах.
- Проверены плотные даты, диапазоны, длинные названия, отрисовка до вставки графика в DOM и сохранение настроек конструктора.


## 0.34.1 — 2026-11-28

- Выпуск настраиваемой аналитики 0.34.0 после исправления ожидания асинхронной ошибки хранилища в браузерном тесте CI. Проверка теперь ждёт завершения операции, не зависит от скорости среды.


## 0.34.0 — 2026-11-28

- Открытые Agile-дашборды с шаблонами Scrum и Kanban: Cycle/Lead Time, распределения, throughput, Aging WIP, CFD, WIP, velocity, план/факт, burnup и burndown.
- Конструктор метрик: начальные и конечные статусы, три правила возвратов, учитываемые/исключаемые статусы, типы задач, SLE и предпросмотр расчёта на задаче.
- Рабочий календарь: часовой пояс, дни недели, часы работы и исключения дат; корректный учёт переходов DST.
- Перестановка и скрытие графиков, сохранённые представления, переход к задачам, таблицы данных и JSON-экспорт профиля с результатами. Профили включены в резервное копирование и восстановление.
- История состава спринта используется для burnup/burndown; неизвестные значения не подменяются нулями. Исторические графики доски явно ограничены текущим фильтром.
- Проверены светлая/тёмная темы, узкие экраны, клавиатура, конфликты сохранения и неполная история на локальных данных.


## 0.33.0 — 2026-11-28

- Единые кастомные переключатели функций, чекбоксы выбора и радиокнопки: клавиатура, фокус, неактивные состояния и системный режим высокой контрастности.
- Настройки карточек: пояснения и актуальное состояние прямо в заголовках свёрнутых групп; закреплённое сохранение раздела и спокойное состояние «Все изменения сохранены».
- Упрощены подписи настроек, убрана лишняя цветная заливка строк; мобильное меню разделов сворачивается, освобождая место для содержимого.
- Общие элементы обновлены на страницах расширения и в изолированных панелях; сохранены темы, поиск, черновики, отмена и совместимость настроек.


## 0.32.2 — 2026-11-28

- Обработчики DOM отбрасывают изменения вне доски и панели задачи; пакет обновлений больше не откладывается бесконечно при непрерывных изменениях. Секундная проверка панели заменена проверкой URL.
- Список карточек переиспользуется внутри обновления; неизменившиеся стили не записываются повторно. Анализ рисков кэшируется по данным, правилам, завершённым статусам и 15-секундному интервалу времени.
- Обход зависимостей роадмэпа использует явный стек без копирования пути для каждого ребра; проверена циклическая цепочка из 12000 узлов.
- Добавлены воспроизводимые нагрузочные замеры и регрессии замены DOM, навигации, скрытых вкладок и инвалидации рисков.

## 0.32.1 — 2026-11-28

- Ускорен анализ задач: история разбирается один раз за расчёт, возвраты считаются за один проход, процентили — бинарным поиском по отсортированным когортам.
- Ускорена подготовка роадмэпа для ИИ: размер JSON считается по добавляемым строкам, без повторной сериализации всей выборки. Лимиты и состав выгрузки сохранены.
- Добавлены регрессии пограничных случаев и воспроизводимый сравнительный бенчмарк.

## 0.32.0 — 2026-11-28

- Настройки → «Стиль Jira»: 12 готовых светлых и тёмных палитр, предпросмотр и стандартное оформление.
- Палитра применяется ко всем страницам подключённой Jira, включая навигацию, доски, задачи, формы и диалоги. Работает независимо от дополнений доски; сохранение обновляет открытые вкладки.
- «Стандартный» удаляет стили плагина и возвращает исходное оформление. Цвета статусов сохраняются. Настройка включается в существующий экспорт и восстановление профиля.
- Проверены сохранение, отмена, перезагрузка настроек, все палитры, динамические диалоги, защита от устаревшего ответа при загрузке и восстановление исходного оформления.

## 0.31.0 — 2026-11-28

- Explain possible Jira slowness causes with supporting measurements, sample sizes, confidence levels, alternative explanations and next checks.
- Separate current Jira observations from historical buffers, external resources and background latency; avoid pooling passive and active measurements or unrelated endpoint latency.
- Show data-quality gaps and measurements near symptom marks. Recompute explanations for saved reports and include them in JSON/Markdown exports.
- Keep browser-only limits explicit: no inferred CPU/JVM/database load, ICMP ping or packet loss. No new permissions, automatic probes or settings migrations.

## 0.30.0 — 2026-11-28

- Выборочное восстановление настроек из нового архива настроек и существующего общего локального архива: выбор разделов, сравнение значений до/после, отмена и проверка формата.
- Автоматическая копия текущих настроек перед применением; скачивание и повторный просмотр копии для возврата выбранных параметров.
- Защита от устаревшего просмотра и параллельных записей: проверка выбранных разделов, общий замок записи, одноразовый просмотр с ограниченным сроком.
- Невыбранные настройки, результаты, снимки, планы и заметки сохраняются. JQL добавляются на паузе без замены существующих; ключ ИИ не экспортируется и не меняется.
- Мастер первоначальной настройки сохраняет черновик до перехода к следующему шагу; при отказе записи остаётся на текущем шаге.
- Новый экран доступен из центра настроек и локальных данных контроля команды; справка — RESTORE.md.


## 0.29.1 — 2026-11-27

- Аудит надёжности: импорт старых профилей сохраняет отсутствующие и неизвестные настройки; проверяет context path и итоговый лимит 30 JQL.
- Перед импортом сохраняется одна локальная копия профиля без ключей ИИ и результатов запросов. Её можно скачать в редакторе профиля; отказ записи прерывает импорт.
- Ошибка доставки настроек во вкладки после сохранения больше не выдаётся за неудачный импорт.
- Сетевой бюджет не обходится при повреждённой конфигурации или ошибке чтения; неудачная запись лимитов сохраняет прежние значения, а неудачная запись слота освобождает его.
- Параллельное сохранение настроек ИИ больше не возвращает удалённый ключ и не затирает только что изменённый.
- Добавлены тесты отказов хранилища, частичных профилей и восстановления настроек из копии.


## 0.29.0 — 2026-11-27

- Единое меню с группами «Работа с командой», «Обслуживание» и «Помощь» в popup, на страницах расширения и внутри Jira. На широком экране — сворачиваемая боковая навигация; на узком — переносимые группы.
- Центр настроек из восьми разделов, поиск по параметрам и синонимам, переход к полю с раскрытием блока, прямые ссылки и поддержка старых якорей. Общее поле Team перенесено в «Команда и правила».
- Профиль команды, правила рисков, иерархия роадмэпа, бюджет запросов и локальные данные открываются в центре через существующие редакторы. Оценки и паспорт метрик остаются привязанными к доске.
- Чекбоксы выровнены слева, кликабельна вся строка; пояснения справа, зависимые возможности сгруппированы. Редкие параметры раскрываются отдельно, названия родительских полей уточнены. Добавлен пример карточки с условными данными.
- Сохранение только изменённых параметров текущего раздела, сохранение черновиков при переключении, отмена, индикатор изменений, предупреждение при закрытии и сообщения возле ошибочного поля. Изменения из другой вкладки и неизвестные текущему интерфейсу ключи не затираются частичным сохранением.
- Ключи хранения и форматы данных сохранены, миграция и сброс не выполняются, новых разрешений нет. Инструкция — SETTINGS.md.

## 0.28.0 — 2026-11-27

- Отдельный пункт «Диагностика Jira» в popup, навигации расширения и меню внутри Jira. Разделы: выводы, сеть и HTTP, сервер/прокси, браузер, нагрузка расширения, отчёты.
- Пассивная запись выбранной вкладки по кнопке: Resource Timing, DNS/TCP/TLS/TTFB/download, HTTP-статусы при доступности, протокол, объёмы ресурсов, long tasks, задержки таймеров видимой вкладки, счётчики необработанных ошибок и отметки сбоя. Запись ограничена 5 минутами и размерами буферов, не перехватывает fetch/XHR.
- HTTP-пробы serverInfo/myself: по одному GET, минимум 2 секунды между стартами, до 10 запросов в серии, тайм-аут 15 секунд, общий бюджет расширения и остановка серии при ошибках. Server-Timing, версия Jira и доступные request/node ID помогают сопоставить наблюдения с логами администраторов.
- JSON/Markdown-отчёты без параметров URL, ключей задач, тел и текстов ошибок; адрес Jira и request/node ID включаются отдельно. До 5 локальных снимков на подключение, открытие без сети и сравнение.
- Неизвестные показатели остаются неизвестными. HTTP-пробы не называются ICMP ping; TTFB не выдаётся за чистое серверное время. CPU/JVM/GC/БД требуют серверного мониторинга. Методика и ограничения — DIAGNOSTICS.md.

## 0.27.0 — 2026-11-27

- Новый раздел «Контроль команды»: 29 согласованных функций управления рисками, потоком, планом и встречами; подробная карта — CONTROL.md.
- Конструктор пороговых правил и объяснимая подсветка карточек доски/бэклога. Очередь внимания, сравнение возраста с историей, возвраты, межкомандные блокеры, проверка зависимостей и полей родителей.
- Журнал состава/оценок спринта, исторический план/факт, признаки возможных переносов и вероятностный прогноз P50/P85/P95 по суточным завершениям. Неполные данные отмечены явно.
- Daily, refinement с локальными отметками, review, ретро, сводка руководителю; редактируемый текст и экспорт Markdown/HTML для Confluence.
- Снимки без сети, свежесть и полнота, диагностика Jira, размеры локальных данных, очистка, общий JSON-архив без ключа ИИ и отдельная копия контроля с проверяемым импортом.
- Общий бюджет Jira API расширения для всех вкладок и модулей: параллельность и интервал, Retry-After/429/5xx, освобождение зависших слотов, сохранение состояния в сессии браузера. Штатные запросы Jira не перехватываются.
- Четыре сценария ИИ: метрики, изменения снимков, качество описания, JQL. Существующий предпросмотр и явная отправка сохранены.
- Новые офлайн-проверки аналитики, загрузчика, бюджета, карточек и полного пользовательского сценария; расширена регрессия светлой/тёмной темы и компактного меню.

## 0.26.0 — 2026-11-27

- Sprint Report: stacked-диаграмма capacity за 3/5/10 спринтов с переключением «План на старте / Завершено» и сегментами по текущим типам задач. Единицы — SP, часы или количество из паспорта доски; неизвестные оценки отмечены явно.
- Загрузка диаграммы только по кнопке: поля и история общих задач загружаются пакетами один раз, переключение показателя работает локально.
- Настраиваемые поля Epic или Component прямо на карточках доски и бэклога: до 8 полей, строки или компактные метки, настройка пустых значений. Используются общие поля связи, запросы родителей разделяются с кнопкой «Родители».
- Ключи задач и HTTP(S)-ссылки в попапах стали кликабельными; текст полей остаётся безопасным.
- Чтение настроек и снимков больше не ждёт сетевых JQL-задач. Объединены одновременные одинаковые чтения; при разрыве канала чтение повторяется один раз. Сохранения и вызовы ИИ автоматически не повторяются; при потере связи выводится понятное сообщение.

## 0.25.0 — 2026-11-27

- Настройки обновления доски Jira: штатный режим, вручную или интервал 30–3600 секунд. Рекомендуемый интервал — 300 секунд.
- Пауза WorkPoller в скрытых вкладках и неактивных окнах включена по умолчанию. Управление не затрагивает сохранение задач, комментариев и другие таймеры Jira.
- Над доской показаны режим и статус совместимости, добавлена кнопка «Проверить Jira». Проверки сохраняют штатное уведомление о новых данных без принудительной перезагрузки и потери несохранённого текста.
- Ручной режим также отключает периодическое обновление дополнений карточек; автоматический задаёт их срок кэша. Первичная загрузка и расписания JQL сохраняются.
- MAIN-world адаптер подключается до регистрации WorkPoller. Неизвестные реализации Jira получают явную подсказку; после установки требуется однократная перезагрузка вкладок.
- Проверены десять вкладок, отсутствие параллельных проверок одной доски, смена режима во время запроса, восстановление штатного режима и сохранение настроек.

## 0.24.26 — 2026-11-27

- Дополнения карточек: срок кэша увеличен с 2 до 5 минут; ручное обновление сохранено.
- Загрузка скрытой вкладки отменяется; запросы дополнений доски выполняются последовательно, с общим Web Lock для вкладок одного origin и паузой 100 мс между запросами.
- При 429/5xx, ошибке сети или таймауте загрузка приостанавливается с увеличением задержки; учитывается Retry-After.
- Каталог полей загружается один раз за цикл для билда и родительских полей.
- Штатное автообновление Jira и расписания JQL не изменены.

## 0.24.25 — 2026-10-19

- Сравнение спринтов: одинаковые предупреждения показываются один раз; убран повтор заголовка, кнопки загрузки выровнены со списком.

## 0.24.24

- Уточнена подсказка роадмэпа: поле Team задаётся в общих настройках расширения, отдельно выбирать его не нужно.

## 0.24.23 — 2026-10-19

- Allow standalone Settings to load the Jira field catalogue without granting report-write operations.
- Use the shared Team field setting for roadmap loads and saved plans; remove the duplicate roadmap picker and clarify the common setting. Historical snapshots keep their original field metadata.

## 0.24.22 — 2026-10-19

- Use neutral styling for successful Tools messages instead of the error background; dismiss previous messages when switching tool sections.

## 0.24.21 — 2026-10-19

- Build the roadmap from the currently displayed hierarchy and field settings, validating them before querying Jira. Saving defaults remains a separate action.

## 0.24.20 — 2026-10-19

- Make roadmap backup and import available in a clearly labelled section before loading a release. Disable controls until the project context is ready.

## 0.24.19 — 2026-10-19

- Put basic metrics and roadmap instructions before advanced details in the built-in help; make chart and board-overview headings subordinate to the metrics section.

## 0.24.18 — 2026-10-19

- Explain that Sprint Report exports are handed to the browser; do not report a saved file before Chrome permits and finishes the download.

## 0.24.17 — 2026-10-19

- Schedule a dedicated alarm for the next JQL query deadline, preventing the periodic watchdog from adding an extra minute to short intervals.
- Restore the deadline alarm on startup and cancel it when schedules are disabled. Keep checkpoint recovery and error backoff.
- Verify scheduled deadlines with unit tests and the real browser Alarms API using synthetic Jira data.

## 0.24.16 — 2026-10-19

- Analyze Kanban backlog using its mapped statuses and board subquery instead of the Scrum-only backlog endpoint.
- Explain unconfigured Kanban backlog and select the working-column mode when backlog has no statuses. Never substitute working-column tasks for backlog tasks.
- Add regression coverage for separate backlog scope and missing status mappings.

## 0.24.15 — 2026-10-19

- Restore settings search inside Jira by mounting it with the shared settings module.
- Keep standalone and embedded filtering consistent; selecting a settings section clears the search and restores hidden cards.
- Cover filtering and navigation reset in the embedded browser regression.

## 0.24.14 — 2026-10-19

- Clear the dependency graph search selection when returning to the whole graph.
- Keep the search field synchronized when opening a selected card’s neighborhood.
- Cover cleared search state in the roadmap browser regression.

## 0.24.13 — 2026-10-19

- Explain empty refinement results: distinguish no source tasks, disabled rules for matching issue types, and no detected problems.
- Verify the no-problems message in the tools browser regression.

## 0.24.12 — 2026-10-19

- Put help section headings and introductory instructions before advanced notes so table-of-contents links land at a clear starting point.
- Remove the server-specific Team field ID from the introductory help text.

## 0.24.11 — 2026-10-19

- Show zero hours when Timepiece reports an explicit zero current state outside working-calendar hours, instead of an unknown-duration warning.
- Keep missing or ambiguous durations unknown; add regression coverage for zero-state matching and incomplete responses.

## 0.24.10 — 2026-10-19

- Hide Gantt-only controls and its legend in dependency graph mode; retain export and AI actions.
- Restore the controls on returning to Gantt without changing their values.
- Verify view switching in the roadmap browser test.

## 0.24.9 — 2026-10-19

- Keep Gantt sprint bands readable when the operating system uses dark mode but embedded Jira uses a light theme.
- Use the active UI surface token instead of a hard-coded dark sprint background.

## 0.24.8 — 2026-10-18

- Show Jira validation details for invalid roadmap JQL instead of suggesting a login problem for every HTTP error.
- Distinguish authentication, permissions, missing API and rate-limit failures; cap server error details.
- Verify root-only JQL scope on real Jira and add regression coverage for query errors and non-JSON failures.

## 0.24.7 — 2026-10-18

- Correct the AI modal disclosure: roadmap analysis sends a compact snapshot without issue summaries or extra fields.
- Add browser coverage for the roadmap-specific disclosure; retain explicit-send and Markdown rendering checks.

## 0.24.6 — 2026-10-18

- Correct embedded help: select Team from Jira field metadata instead of assuming a fixed ID.
- Align roadmap AI help with the compact snapshot and explicit omitted-row preview.
- Verify real Jira Team clear/save via Enter and persistence, parent fields in Kanban/backlog, Timepiece day units, and independent backlog analysis toggle.

## 0.24.5 — 2026-10-18

- Stop embedded workspace keyboard events from reaching Jira shortcuts; keep workspace keyboard handlers scoped to its shadow root.
- Make selected tabs and pressed view buttons visible in the Jira theme.
- Describe backup export as handed to the browser rather than claiming the file was saved.
- Verify real roadmap snapshots, zero-change comparison, local date scenario, conflict recalculation, scenario persistence and reset to original plan. Export and capacity need follow-up verification on the updated extension.


## 0.24.4 — 2026-10-18

- Use the explicitly configured Team field in new JQL reports instead of assuming customfield_10200; preserve saved query columns.
- Remove the incorrect hardcoded Team field name alias.
- Verify real Jira JQL creation, metadata loading, column order, unchanged rerun and exact Summary change detection. Restore the test issue after verification.


## 0.24.3 — 2026-10-18

- Consolidate embedded workspace migration into one update for joint real-Jira verification.
- Preserve short nonzero metric durations in cards and charts instead of rounding them to zero.
- Update percentile explanations when P50/P70/P80/P85 changes.
- Include embedded workspace regression in the standard browser suite.


## 0.24.2 — 2026-10-18

- Fix Team field discovery in embedded Settings through the existing sender-validated fields bridge.
- Keep the protected connection form disabled after asynchronous loading in embedded mode.
- Use the common configured Team field for refinement requests and missing-Team checks.
- Verify real Jira refinement selection (Scrum backlog/future sprint, Kanban column), profile export, notes create/edit and cross-view loading, Team search in Kanban Details, and Timepiece status popup. Full real-server regression remains in progress.
- Add regressions for installation-specific Team IDs and embedded field loading.

## 0.24.1 — 2026-10-18

- Keep embedded section navigation visible and route Help/Settings anchor links within Jira.
- Align metric selectors and compact roadmap tree controls in the Jira theme; preserve dependency legend colors.
- Hide Gantt controls in graph mode while keeping issue details accessible.
- Fall back to a full-window Gantt when browser fullscreen is unavailable; Escape restores the view.
- Discover the default Team field by name instead of assuming an installation-specific ID. Saved mappings remain unchanged.
- Add regressions for anchor navigation, denied fullscreen and Team field detection.

## 0.24.0 — 2026-10-18

- Embed Roadmap, Tools and general Settings in the Jira workspace, sharing existing controllers and data with standalone pages.
- Isolate roadmap persistence to the configured Jira/project; keep graph positions, snapshots and scenarios in their existing namespaces.
- Dispose requests, graph instances and document/window/storage listeners when switching sections.
- Keep server permission grants and AI key entry in the protected extension settings tab, with explicit buttons in embedded Settings.
- Verify all section transitions and preference saving in embedded browser tests, plus standalone Roadmap, Tools and Team settings regressions.


## 0.23.0 — 2026-10-18

- Add shared embedded navigation between Metrics, JQL reports and Help under the Jira header.
- Reuse report CRUD, schedules, results, field selection and notification actions through a sender-validated, operation-allowlisted bridge.
- Notify embedded reports of background updates without polling Jira; remove listeners and close dialogs on leaving the section.
- Scope controllers to their own content and ignore obsolete section loads. Keep Roadmap, Tools and Settings as explicit standalone links for the next migration stages.
- Verify embedded JQL creation and section transitions, plus standalone report regression.


## 0.22.1 — 2026-10-18

- Apply the Jira/AUI theme consistently to the embedded metrics shell and nested reports, including entry from Dashboard pages.
- Remove the fixed white workspace background; follow Jira surface tokens with a light Server fallback regardless of the OS theme.
- Add browser regression checks for shell, settings and nested theme under a dark OS preference.


## 0.22.0 — 2026-10-18

- Add a Board Plus entry in the configured Jira header, opening Metrics in an isolated Shadow DOM workspace beneath the native header.
- Load metric modules on demand, reuse the existing metrics controller, and cancel requests/remove listeners when closing.
- Preserve standalone pages and share dashboard preferences through a restricted background bridge; no general storage access is exposed.
- Keep the lightweight menu registration separate from board-only enhancements.
- Verify embedded open/close/reopen, board loading, standalone metrics and bridge authorization using mocks.


## 0.21.2 — 2026-10-18

- Keep loaded tasks with unconfirmed parent relationships under collapsible virtual parent-type groups instead of aborting the roadmap.
- Preserve descendants, issue links and data-quality warnings; virtual headings do not enter issue metrics or exports as fake issues.
- Continue rejecting ambiguous relationships and retain exact-parent verification.


## 0.21.1 — 2026-10-18

- Recover hierarchy links when Jira search omits or cannot serialize the configured parent field, including Epic Link.
- Verify each missing relationship with exact-parent JQL using the selected field; reject ambiguous or unconfirmed parents rather than guessing.
- Bound fallback checks to 100 per load and record recovered links in data-quality warnings.
- Add regression coverage for absent fields, confirmed links and ambiguous parents.


## 0.21.0 — 2026-10-18

- Organize roadmap into accessible tabs and collapse setup after loading.
- Overlay original Jira dates as dashed bars in local scenarios.
- Add approximate workload by week or sprint with separate period capacity and explicit missing estimates.
- Add validated, same-context backup/restore of missing local roadmap sections without overwriting existing data.
- Keep the default 2000-issue limit and allow an explicit 5000-issue load; verify 5000 issues and 4999 dependencies using paginated Jira mocks.
- Verify tabs, scenarios, backup and period flows in light and dark browser tests.


## 0.20.27 — 2026-10-18

- Add local what-if date overrides from the issue inspector without writing to Jira.
- Recalculate hierarchy rollups, deadline/cutoff risks and dependency conflicts on a cloned baseline; retain original sprint dates and statuses.
- Save/select/delete up to 20 local scenarios per release and return to the loaded Jira baseline.
- Mark scenario mode in full-screen navigation, exports, AI payloads and snapshots; validate scope/mapping compatibility on restore.
- Test baseline immutability, conflict recalculation and scenario persistence/browser flows.


## 0.20.26 — 2026-10-18

- Add roadmap progress by team at a selected hierarchy level, excluding parent/child double counting and external blockers.
- Support configurable Story Points field and Original Time Estimate hours; preserve unknown versus zero estimates and show weighted progress only with complete estimates.
- Add local whole-release capacity targets per team/type set/unit with explicit uncertainty for incomplete estimates.
- Verify mixed estimates, status completion, hour conversion, capacity persistence and browser flows in both themes.


## 0.20.25 — 2026-10-18

- Save and delete local roadmap baselines (up to 20 per server/project/version field/release).
- Compare a baseline with the loaded plan: membership, titles, hierarchy, statuses, teams, dates, sprints and blockers; show cutoff/release-date changes separately.
- Reject incompatible scopes/mappings and ignore ordering or load timestamps to avoid false changes.
- Display comparison direction, data timestamps and paginated differences with Jira links; document storage and comparison limits.


## 0.20.24 — 2026-10-18

- Explain roadmap risks with concrete deadline/cutoff dates, calendar-day overruns, child schedule drivers and missing end dates.
- Show explanations in the problem table and issue inspector, with clickable issue references.
- Explain dependency conflicts, cleared blockers and unavailable dates in the dependency table and inspector.
- Test same-day dependency conflicts, configured cleared statuses, missing data and browser rendering.


## 0.20.23 — 2026-10-18

- Add named local roadmap plans per Jira server/project (up to 50): create, restore, update/rename and delete.
- Preserve scope, version field/release, hierarchy and field mappings, development cutoff, Team filter and Gantt view preferences.
- Restore configuration without automatically querying issues; validate current metadata and explicitly rebuild for fresh results.
- Cover persistence across reload, renaming, separate copies, deletion and restored field configuration in browser tests.


## 0.20.22 — 2026-10-18

- Build dependency graph on demand instead of while the Gantt tab is active.
- Paginate problem, dependency and quality tables at 50 rows, retaining full-plan counts and exports.
- Index dependency lookups and conflict membership to avoid repeated issue scans.
- Verify a full mocked 2000-issue load with server-capped pagination and 1999 dependencies, plus the existing 5000-row Gantt fixture in both themes.
- Retain the 2000-issue loading and 250-node graph limits.


## 0.20.21 — 2026-10-18

- Restrict injected Jira scripts to RapidBoard and issue browse routes instead of the whole configured Jira site.
- Exit content entry points before initializing timers, observers or messaging on Plans and unrelated pages.
- Add no-initialization regression coverage for Plans, Structure and dashboards; retain board, Details, notes and Sprint report behavior.
- Reload existing Jira tabs after updating to remove previously injected scripts. This isolates unnecessary activity; a Plans refresh caused by the extension has not been reproduced.


## 0.20.20 — 2026-10-18

- Add native full-screen Gantt with search/navigation, full available width and height, and issue inspector inside the full-screen view.
- Redraw on full-screen changes while preserving scroll; exit via button or browser Escape.
- Verify full-screen entry/exit and issue inspection in browser tests.


## 0.20.19 — 2026-10-18

- Virtualize Gantt plans over 100 rows, rendering the visible window with overscan while retaining complete navigation indexes.
- Schedule scroll rendering with requestAnimationFrame and dispose old listeners on redraw/reset.
- Render dependency arrows near visible endpoints; preserve full dependency tables and exports.
- Fix graph-to-Gantt navigation to reach unrendered rows.
- Test 5000 synthetic rows, distant navigation, scrolling, dependency visibility and redraw position; Jira loading limit remains 2000.


## 0.20.18 — 2026-10-18

- Search loaded roadmap issues by key/title, expand ancestors and focus the matching Gantt row without Jira requests.
- Add persistent tree width, date navigation and a non-modal issue inspector with Escape/focus restoration.
- Preserve timeline scroll during redraw and index hierarchy inclusion/dependency endpoints to avoid repeated scans.
- Verify navigation, light/dark layouts and existing roadmap workflows with browser mocks.


## 0.20.17 — 2026-10-18

- Respect hidden component controls for non-component roadmap scopes.
- Fill wide timeline viewports, compact rows with room for warnings and wrap issue titles to two lines.
- Group view, display, hierarchy and export/AI controls; clarify inherited feature Due Date.


## 0.20.16 — 2026-10-18

- Add roadmap root scope: components, labels, favourite Jira filters, custom JQL or the whole project; preserve descendant traversal.
- Build explicitly after selecting scope/release and hide stale results when parameters change.
- Group hierarchy, dates/teams, columns and validation settings into disclosures; document scope rules.


## 0.20.15 — 2026-10-18

- Group metrics into current board, period results, completion time and Scrum trends with plain-language guidance.
- Collapse calculation settings and detailed tables; keep the current overview open initially.
- Switch between board overview and the selected sprint report without reloading either view.


## 0.20.14 — 2026-10-18

- Load Jira fields automatically in settings and offer Team candidates with searchable names and IDs.
- Accept unique exact names or manual IDs; reject ambiguous names and preserve the configured selection.

## 0.20.13 — 2026-10-18

- Organize team dashboard filters into period/selection and calculation parameter groups.
- Align board, mode and sprint selectors and responsive control grids in both themes.

## 0.20.12 — 2026-10-18

- Group sprint metrics into scope, plan completion, estimates, and cycle time/reopens sections with responsive tile grids.
- Hide the estimates section for count-only boards; preserve calculations and filters.

## 0.20.11 — 2026-10-18

- Align sprint assignee, issue type and percentile filters in a responsive grid with labels above inputs and actions below lists.
- Use evenly sized metric tiles and stack filters in narrow panels.
- Align export labels and controls without changing Jira-native styling or report behavior.

## 0.20.10 — 2026-10-18

- Clarify that the full JQL notification mode covers new issues, departed issues and changed column values.
- Explain comparison with the previous successful query run and scope to selected report columns, with accessible help text.

## 0.20.9 — 2026-10-18

- Show sprint cycle time and status age with two decimal places; tiny positive durations remain distinct from zero.
- Keep the percentile explanation consistent with the selected P50/P70/P80/P85.
- Add browser coverage for minute-scale cycle time and every percentile explanation.

## 0.20.8 — 2026-10-18

- Avoid displaying a hardcoded Timepiece version in status duration tooltips.
- Display small positive status durations as < 0.01 in the selected unit instead of rounding them to zero.
- Verified Timepiece 6.5.15.87 current-visit data on the live test board.

## 0.20.7 — 2026-10-18

- Calculate Jira status age on cards using the response Date header, avoiding temporary invalid-history errors when the Jira clock is ahead of the browser.
- Keep local-clock fallback when the server omits Date; history consistency checks remain enabled.
- Added a browser regression with future transitions relative to the client clock.

## 0.20.6 — 2026-10-18

- Added a configurable Shared Team field ID for the Details editor; read, edit metadata and save now use the selected field.
- Fixed backlog enhancements, private-note card discovery and AI board snapshots for compact Jira backlog cards.
- Recognized the planning.nodetail backlog route in Team, card enhancements and private notes.
- Added regression coverage for a non-default Team field and compact backlog cards.

## 0.20.5 — 2026-10-18

- Restored offline report, metrics and refinement browser tests after the shared theme preference was introduced.
- Updated extension smoke coverage for the popup theme selector and neutral project fixture.
- Added `npm run test:browser` to run all 16 browser scenarios and report every failure.
- These checks use synthetic Jira fixtures; they do not certify compatibility with a live Jira installation.

## 0.20.4 — 2026-10-11

- Added optional support links in the popup and settings, opening the donation page in a new tab.
- Published source, tests and development documentation on GitHub; added automated checks.
- Added reproducible release packaging and GitHub Releases automation. Manual RETEST notes remain local.

## 0.20.3

- Replaced internal example masks with neutral placeholders in roadmap settings and help.

## 0.20.2

- Removed role-specific naming from the interface, documentation and default AI prompt.

## 0.20.1

- Faster graph wheel zoom, zoom buttons and increased maximum zoom.
- Persistent light, dark and system theme selection from the popup, synchronized across extension tabs.

## 0.20.0

- Interactive dependency graph with hierarchy aggregation, focus, filters and locally saved positions.
- Selective dependency arrows on the Gantt chart.

## 0.19.0

- Compact AI roadmap payload with explicit coverage reporting.
- Sticky Gantt header, hierarchy colors, branch exclusion masks and configurable issue tables.

## 0.18.0

- Configurable fields from parent Epic and Component on board and backlog cards.

## 0.17.0

- Local development cutoff per release, UTC date exports and clearer roadmap presentation.

## Earlier versions

- Shared Team editing, optional board enhancements, private notes, scheduled JQL reports, Scrum/Kanban metrics, refinement tools, roadmap and optional AI analysis.
