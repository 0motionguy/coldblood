// Colly as its documentation shows it: OnHTML("a[href]") follows the links, OnResponse keeps the page. It hands over HTML.
// By itself it asks for one page after the other; with a number of requests at once it runs Async with a LimitRule, as its example for that does.
package main

import (
	"bufio"
	"encoding/json"
	"net/url"
	"os"
	"strconv"
	"sync"

	"github.com/gocolly/colly/v2"
)

func main() {
	address, out := os.Args[1], os.Args[4]
	pages, _ := strconv.Atoi(os.Args[2])
	at, _ := strconv.Atoi(os.Args[3])
	home, _ := url.Parse(address)
	file, err := os.Create(out + "/pages.jsonl")
	if err != nil {
		panic(err)
	}
	book := bufio.NewWriter(file)
	keep := json.NewEncoder(book)
	var turn sync.Mutex
	kept := 0

	c := colly.NewCollector(colly.AllowedDomains(home.Hostname()), colly.MaxDepth(50), colly.Async(at > 0))
	c.IgnoreRobotsTxt = false
	if at > 0 {
		c.Limit(&colly.LimitRule{DomainGlob: "*", Parallelism: at})
	}
	c.OnHTML("a[href]", func(e *colly.HTMLElement) { e.Request.Visit(e.Attr("href")) })
	c.OnResponse(func(r *colly.Response) {
		turn.Lock()
		defer turn.Unlock()
		if kept++; kept <= pages {
			keep.Encode(map[string]string{"url": r.Request.URL.String(), "html": string(r.Body)})
		}
	})
	c.Visit(address)
	c.Wait()
	book.Flush()
	file.Close()
}
