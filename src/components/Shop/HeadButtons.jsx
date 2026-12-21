import ButtonBack from './ButtonBack'
import ButtonClients from './ButtonClients'
import ButtonSpendings from './ButtonSpendings'
import ButtonArrival from './ButtonArrival'
import Reports from './Reports/Reports'
import * as S from './styles'
import ButtonWorkDays from '@/components/Shop/ButtonWorkDays'
import ButtonProductView from '@/components/Shop/ButtonProductView'
import { Button } from '@/components/ui'
import { MODALS } from '@/constants/constants'
import { registerDynamicModal } from '@/helpers/useDynamicModal'
import { useModal } from '@ebay/nice-modal-react'

registerDynamicModal(MODALS.LABELS_MODAL, import('@/components/modals/LabelsModal/LabelsModal'))
registerDynamicModal(MODALS.BARCODES_MODAL, import('@/components/modals/BarcodesModal/BarcodesModal'))

const HeadButtons = ({isSale, shop, isMain, isArrival}) => {
    const { show: showLabels } = useModal(MODALS.LABELS_MODAL)
    const { show: showBarcodes } = useModal(MODALS.BARCODES_MODAL)

    return (
      <S.Flex>
        {!isMain && <ButtonBack/>}
        {<Reports shop={shop}/>}
        {isSale && <ButtonSpendings shop={shop}/>}
        <ButtonWorkDays shop={shop}/>
        <ButtonClients shop={shop}/>
        {isArrival && <ButtonArrival shop={shop}/>}
        <ButtonProductView/>
        {isMain && shop != null && (
          <>
            <Button type="button" onClick={() => showLabels({ shop, queueShop: shop })}>Цінники</Button>
            <Button type="button" onClick={() => showLabels({ shop, queueShop: 0 })}>Цінники з бази</Button>
            <Button type="button" onClick={() => showBarcodes({ shop })}>Штрихкоди</Button>
          </>
        )}
      </S.Flex>
    )
}

export default HeadButtons
