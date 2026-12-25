# Changelog

## 1.0.0 (2026-12-25)


### Features

* бронировать выбранный слот без пересечений ([#10](https://github.com/eddardlax6/ai-for-developers-project-386/issues/10)) ([3079bde](https://github.com/eddardlax6/ai-for-developers-project-386/commit/3079bdefb56c3209054ee028086765ae5c592d64))
* выдавать свободные слоты типа встречи на 14 дней ([#9](https://github.com/eddardlax6/ai-for-developers-project-386/issues/9)) ([d9470ed](https://github.com/eddardlax6/ai-for-developers-project-386/commit/d9470ed11aca57b379659cec14318d215bc22a11))
* добавить каркас календаря звонков ([c37da1c](https://github.com/eddardlax6/ai-for-developers-project-386/commit/c37da1cda3cde4feb7d2357d70b1a4f81b6b0355))
* добавить страницу выбора типа встречи ([e7fc2d3](https://github.com/eddardlax6/ai-for-developers-project-386/commit/e7fc2d37e0bc6ac862ce32367d30777393963c9c))
* отдавать каталог типов встреч из API ([#7](https://github.com/eddardlax6/ai-for-developers-project-386/issues/7)) ([ff56bfc](https://github.com/eddardlax6/ai-for-developers-project-386/commit/ff56bfcfdeb1a8d05cfcdec72463908405cbc199))
* показать каталог типов встреч на странице /meetings ([#7](https://github.com/eddardlax6/ai-for-developers-project-386/issues/7)) ([3705ec9](https://github.com/eddardlax6/ai-for-developers-project-386/commit/3705ec92b2589a53eae22ae72bcb4cf07ed96248))
* секция «Предстоящие встречи» на странице владельца ([#11](https://github.com/eddardlax6/ai-for-developers-project-386/issues/11)) ([5e1a949](https://github.com/eddardlax6/ai-for-developers-project-386/commit/5e1a949be546ad9ad17611aee0cc78dc573d4ea9))
* сервер слушает PORT и раздаёт собранный фронтенд из STATIC_DIR ([99c6f71](https://github.com/eddardlax6/ai-for-developers-project-386/commit/99c6f71dfc56595b2b3e2ea707fd3adaa875fd96))
* создавать тип встречи через API ([#8](https://github.com/eddardlax6/ai-for-developers-project-386/issues/8)) ([f6b2ebb](https://github.com/eddardlax6/ai-for-developers-project-386/commit/f6b2ebb16ef880885af10947eba7229f76bc8a15))
* список предстоящих встреч владельца через API ([#11](https://github.com/eddardlax6/ai-for-developers-project-386/issues/11)) ([57dcce9](https://github.com/eddardlax6/ai-for-developers-project-386/commit/57dcce95261edf32243fc10371ae6d6a2c397e4f))
* страница владельца с формой нового типа встречи ([#8](https://github.com/eddardlax6/ai-for-developers-project-386/issues/8)) ([c180fed](https://github.com/eddardlax6/ai-for-developers-project-386/commit/c180fed02f66bf99545ec0ef7786bb0bee090ad8))
* страница выбора времени со свободными слотами ([#9](https://github.com/eddardlax6/ai-for-developers-project-386/issues/9)) ([0927c7a](https://github.com/eddardlax6/ai-for-developers-project-386/commit/0927c7a1c8f688b2105991d2619b4b5dc5037474))
* форма гостя и подтверждение на странице выбора времени ([#10](https://github.com/eddardlax6/ai-for-developers-project-386/issues/10)) ([91a6a9c](https://github.com/eddardlax6/ai-for-developers-project-386/commit/91a6a9c810a2723b36667fa5aa316f41e36aa960))


### Bug Fixes

* в текстах для гостя — «время» вместо «слота»; термины «слот» и «окно записи» в словаре ([#10](https://github.com/eddardlax6/ai-for-developers-project-386/issues/10)) ([69a9df5](https://github.com/eddardlax6/ai-for-developers-project-386/commit/69a9df5ea1ede44e673dcb0235908e401919e8cb))
* кнопка формы гостя остаётся зелёной поверх стилей кнопок календаря ([#10](https://github.com/eddardlax6/ai-for-developers-project-386/issues/10)) ([870bbb5](https://github.com/eddardlax6/ai-for-developers-project-386/commit/870bbb533a653f8b101830df6df7af988000238d))
* правила полей записи по спецификации и безотказный идентификатор записи ([#10](https://github.com/eddardlax6/ai-for-developers-project-386/issues/10)) ([d098238](https://github.com/eddardlax6/ai-for-developers-project-386/commit/d098238be55917d0ba30b14ab228fd263c6dcd0b))
* правила полей типа встречи по спецификации — без лимитов длины и верхней границы длительности ([#8](https://github.com/eddardlax6/ai-for-developers-project-386/issues/8)) ([220077a](https://github.com/eddardlax6/ai-for-developers-project-386/commit/220077a0bcba9b447aa92aaa84590f983e2e1d56))
* проверять регистр полей API и исключать переполнение длительности при записи ([#10](https://github.com/eddardlax6/ai-for-developers-project-386/issues/10)) ([84ef47a](https://github.com/eddardlax6/ai-for-developers-project-386/commit/84ef47a7556abec92cc21a259943eb10a4bbf798))
* сдвигать окно записи в московскую полночь ([#9](https://github.com/eddardlax6/ai-for-developers-project-386/issues/9)) ([aaa252d](https://github.com/eddardlax6/ai-for-developers-project-386/commit/aaa252dd824a48932bc9787d502f64d61af106eb))
* снова включать «Создать» после ошибки повторного идентификатора ([#8](https://github.com/eddardlax6/ai-for-developers-project-386/issues/8)) ([9ddfd11](https://github.com/eddardlax6/ai-for-developers-project-386/commit/9ddfd1111d0b0269bdf3a0708c1d716ec463a4db))
* убрать демо-типы — сервер стартует с пустым каталогом ([#7](https://github.com/eddardlax6/ai-for-developers-project-386/issues/7)) ([61bdce4](https://github.com/eddardlax6/ai-for-developers-project-386/commit/61bdce4ec343134533d559d9fe8ed89d444144ff))
* удалять том e2e после общего прогона ([#7](https://github.com/eddardlax6/ai-for-developers-project-386/issues/7)) ([24ce545](https://github.com/eddardlax6/ai-for-developers-project-386/commit/24ce5455132ac64ec6cd470068bdd4c8e01bdee0))
