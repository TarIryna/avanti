import * as S from "./styles";
import ListItem from "./ListItem";
import { sumInvoiceSizes } from "@/helpers/invoiceQuantity";

const InvoiceList = ({ items, setItems }) => {
  const deleteItem = (id) => {
    console.log('delete')
    const newList = items.filter((item) => item.productCode !== id);
    setItems(newList);
  };

  const updateItems = (updatedSizes, code, price) => {
    const newItem = items.find((i) => i.productCode === code);
    if (newItem) {
      const quantity = sumInvoiceSizes(updatedSizes);
      newItem.sizes = updatedSizes;
      newItem.quantity = quantity;
      newItem.price = price;
      newItem.total = Math.round(quantity * price * 100) / 100;
    }
    setItems((prevItems) =>
      prevItems.map((item) => (item.productCode === newItem.productCode ? newItem : item)),
    );
  };

  return (
    <S.ListWrapper>
      <S.InvoiceTable>
        <thead>
          <tr>
            <th scope="col">Товар</th>
            <th scope="col" className="numeric">Кількість</th>
            <th scope="col" className="numeric">Ціна</th>
            <th scope="col" className="numeric">Сума</th>
            <th scope="col" aria-label="Дії" />
          </tr>
        </thead>
        <tbody>
          {[...items].reverse().map((item) => (
            <ListItem
              item={item}
              updateItems={updateItems}
              deleteItem={deleteItem}
              key={item.productCode}
            />
          ))}
        </tbody>
      </S.InvoiceTable>
    </S.ListWrapper>
  );
};

export default InvoiceList;
