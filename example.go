package main

import "fmt"

var min_text int = 10

// □ ◪ ■ > x
func maine() {
	fmt.Println("Прототип «Бегущий список»\n")
	lineText := 15
	creat_map_head(lineText)

	addTask([]int{0, 1, 2, 4}, []string{">", ">", "■"}, "Купить продукты", 1, lineText)
	addTask([]int{3}, []string{"■"}, "Позвонить маме", 2, lineText)
	addTask([]int{1, 3, 4, 5}, []string{"■", "◪", "□", "□"}, "Прочитать главу", 3, lineText)
	addTask([]int{0, 2, 4}, []string{"■", "■", "□"}, "Тренировка", 4, lineText)
	addTask([]int{4}, []string{"□"}, "Сходить к зубному", 5, lineText)
	addTask([]int{1, 2, 3, 4}, []string{">", ">", ">", "□"}, "Записаться к врачу", 6, lineText)
	addTask([]int{0, 1, 2, 3, 4, 5, 6}, []string{"■", "■", "■", "■", "□", "□", "□"}, "Принимать лекарства утром", 7, lineText)

	// закрывающая линия
	fmt.Print("+---+---+---+---+---+---+---+  +-")
	for i := 0; i < lineText+min_text; i++ {
		fmt.Print("-")
	}
	fmt.Println("-+--+")
}

func creat_map_head(line_text int) {
	//+---+---+---+---+---+---+---+  +--------------------------+--+
	//| П | В | С | Ч | П | С | В |  |       Список дел         |№ |
	//+---+---+---+---+---+---+---+  +--------------------------+--+

	// Первая трочка
	fmt.Print("+---+---+---+---+---+---+---+  +-")
	for i := 0; i < line_text+min_text; i++ {
		fmt.Print("-")
	}
	fmt.Println("-+--+")

	// Вторая трочка
	fmt.Print("| П | В | С | Ч | П | С | В |  | ")
	fmt.Print("СПИСОК ДЕЛ")
	for i := 0; i < line_text; i++ {
		fmt.Print(" ")
	}
	fmt.Println(" |№ |")

	// третья строчка
	fmt.Print("+---+---+---+---+---+---+---+  +-")
	for i := 0; i < line_text+min_text; i++ {
		fmt.Print("-")
	}
	fmt.Println("-+--+")
}

// addTask печатает строку задачи, выровненную по шапке creat_map_head.
// addTask печатает строку задачи, выровненную по шапке creat_map_head.
// days   — индексы дней (0=Пн ... 6=Вс), куда ставить статусы.
// status — символы статусов; status[i] ставится в days[i].
// Если len(status) < len(days) — лишние дни остаются пустыми.
// Если status == nil — все дни пустые.
func addTask(days []int, status []string, note string, num int, line_text int) {
	cell := [7]string{}
	for i, d := range days {
		if d < 0 || d > 6 {
			continue
		}
		if i < len(status) {
			cell[d] = status[i]
		}
	}

	fmt.Print("|")
	for i := 0; i < 7; i++ {
		if cell[i] == "" {
			fmt.Print("   |")
		} else {
			fmt.Printf(" %s |", cell[i])
		}
	}
	fmt.Print("  ")

	width := min_text + line_text
	r := []rune(note)
	if len(r) > width-1 {
		r = r[:width-1]
	}
	fmt.Printf("| %-*s|%2d|\n", width+1, string(r), num)
}
