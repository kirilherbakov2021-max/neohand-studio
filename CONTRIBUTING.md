# Как помочь проекту / Contributing

Issues and pull requests are welcome in Russian or English. Use synthetic input only. Never include personal handwriting, photos, JSON libraries or machine commands.

Особенно полезны наблюдения о работе в Safari на Intel Mac, о потерянных штрихах при пересечении линий и о масштабе SVG в программах для плоттеров. Для повторения ошибки нарисуйте обезличенную фигуру. Укажите версию браузера, ОС и шаги. Не прикладывайте личные материалы.

## Локальная разработка

Откройте index.html без сервера. Для проверок из корня проекта с Node.js выполните

```sh
node test.js
node vision-test.js
node registry-test.js
node core-test.js
node motion-test.js
node simulator-test.js
node browser-test.js
```

Двум последним сценариям требуется доступный в Node модуль Playwright и Edge в Windows или Chromium в других системах. Тесты используют отдельный профиль браузера и синтетические линии. Команда `.\Start.cmd --check` в Windows выводит имя выбранного HTML без запуска.

## Сборка

В Windows выполните `py -3 package.py`, на Mac — `python3 package.py`. Достаточно Python 3.9+ со стандартной библиотекой. В Git сборка читает файлы последнего коммита HEAD. В распакованном архиве она читает исходники с диска. Список разрешённых входных файлов находится в package.py. ZIP создаётся на уровень выше, существующий файл с тем же именем заменяется. Для генерации PDF отдельно нужны Windows, Node.js, ReportLab и pypdfium2. Готовые PDF включены в проект.

Не добавляйте личные данные в Git. Перед коммитом проверьте `git diff --cached --stat`. В описании изменения укажите проверенные системы и ограничения. Не снимайте блокировки экспорта ради прохождения тестов.
